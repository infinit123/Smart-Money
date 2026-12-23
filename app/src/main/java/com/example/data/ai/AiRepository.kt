package com.example.data.ai

import android.graphics.Bitmap
import android.util.Log
import com.example.model.AdvisorChatMessage
import com.example.model.AiAnalysisResult
import com.example.model.AiInsight
import com.example.model.FinancialSnapshot
import com.example.model.InsightSeverity
import com.example.model.ParsedDraftTransaction
import com.example.model.TransactionCategory
import com.example.model.TransactionSource
import com.example.model.TransactionType
import com.example.model.WalletType
import com.example.util.formatAmount
import com.google.firebase.Firebase
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.Content
import com.google.firebase.ai.type.QuotaExceededException
import com.google.firebase.ai.type.RequestTimeoutException
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.ServerException
import com.google.firebase.ai.type.ThinkingLevel
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.ai.type.thinkingConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.withTimeout
import org.json.JSONArray
import org.json.JSONObject
import java.util.UUID
import kotlin.math.roundToInt

private const val TAG = "FirebaseAiRepository"
private const val PRIMARY_MODEL = "gemini-4-hydrogen"
private const val FALLBACK_MODEL = "gemini-3.5-flash-lite"
private const val PRIMARY_TIMEOUT_MS = 25_000L
private const val FALLBACK_TIMEOUT_MS = 35_000L

private val TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:429|503|504)\\b")
private val NON_TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:400|401|403)\\b")
private val TRANSIENT_SERVER_ERROR_PHRASES = listOf(
    "unavailable",
    "overloaded",
    "high demand",
    "resource exhausted",
    "resource_exhausted",
    "quota",
    "rate limit",
    "too many requests",
    "deadline exceeded",
)

interface AiRepository {
    suspend fun analyzeFinances(snapshot: FinancialSnapshot, recentContext: String): AiAnalysisResult
    fun askAdvisorStream(
        question: String,
        history: List<AdvisorChatMessage>,
        snapshot: FinancialSnapshot,
        recentContext: String,
    ): Flow<String>
    suspend fun extractReceiptTransaction(bitmap: Bitmap, currency: String): ParsedDraftTransaction
    suspend fun parseNaturalLanguageExpense(input: String, currency: String): ParsedDraftTransaction
    suspend fun categorizeBatch(items: List<ParsedDraftTransaction>): List<ParsedDraftTransaction>
}

class FirebaseAiRepository : AiRepository {

    private val analysisSchema: Schema = Schema.obj(
        properties = mapOf(
            "healthScore" to Schema.integer(description = "Scor sănătate financiară între 0 și 100"),
            "headline" to Schema.string(description = "Titlu scurt și motivant în română (max 8 cuvinte)"),
            "summary" to Schema.string(description = "Rezumat concis (1-2 propoziții) al situației financiare"),
            "insights" to Schema.array(
                description = "Lista de 3-4 recomandări personalizate și concrete pentru optimizarea bugetului",
                items = Schema.obj(
                    properties = mapOf(
                        "title" to Schema.string(description = "Titlu scurt al recomandării"),
                        "description" to Schema.string(description = "Explicație concretă cu cifre reale din datele utilizatorului"),
                        "impactLabel" to Schema.string(description = "Etichetă scurtă de impact, ex: Economie: ~250 RON/lună"),
                        "severity" to Schema.enumeration(
                            values = listOf("POSITIVE", "INFO", "WARNING", "TIP"),
                            description = "Tipul recomandării",
                        ),
                    ),
                ),
            ),
        ),
    )

    private val advisorSystemInstruction: Content = content {
        text(
            "Ești Smart Money AI, un consilier financiar personal premium, calm, empatic și extrem de practic, care răspunde exclusiv în limba română. " +
                "Analizează mereu cifrele reale primite despre veniturile, cheltuielile, categoriile și bugetele utilizatorului. " +
                "Oferă recomandări concrete, clare, acționabile și scurte, folosind valori exacte în moneda utilizatorului. " +
                "Nu inventa tranzacții care nu există în date. Nu oferi sfaturi de investiții riscante garantate; menționează prudent că sunt recomandări de organizare a bugetului. " +
                "Folosește formatare curată cu fraze scurte și paragrafe aerisite, fără markdown excesiv (evită tabele sau ###)."
        )
    }

    private fun analysisConfig(level: ThinkingLevel) = generationConfig {
        responseMimeType = "application/json"
        responseSchema = analysisSchema
        maxOutputTokens = 4096
        thinkingConfig = thinkingConfig {
            thinkingLevel = level
        }
    }

    private fun chatConfig(level: ThinkingLevel) = generationConfig {
        maxOutputTokens = 2048
        thinkingConfig = thinkingConfig {
            thinkingLevel = level
        }
    }

    private val primaryAnalysisModel: GenerativeModel by lazy {
        Firebase.ai.generativeModel(
            modelName = PRIMARY_MODEL,
            generationConfig = analysisConfig(ThinkingLevel.LOW),
            systemInstruction = advisorSystemInstruction,
        )
    }

    private val fallbackAnalysisModel: GenerativeModel by lazy {
        Firebase.ai.generativeModel(
            modelName = FALLBACK_MODEL,
            generationConfig = analysisConfig(ThinkingLevel.MINIMAL),
            systemInstruction = advisorSystemInstruction,
        )
    }

    private val primaryChatModel: GenerativeModel by lazy {
        Firebase.ai.generativeModel(
            modelName = PRIMARY_MODEL,
            generationConfig = chatConfig(ThinkingLevel.LOW),
            systemInstruction = advisorSystemInstruction,
        )
    }

    private val fallbackChatModel: GenerativeModel by lazy {
        Firebase.ai.generativeModel(
            modelName = FALLBACK_MODEL,
            generationConfig = chatConfig(ThinkingLevel.MINIMAL),
            systemInstruction = advisorSystemInstruction,
        )
    }

    private fun isTransientAiFailure(e: Exception): Boolean {
        if (e is RequestTimeoutException || e is QuotaExceededException) {
            return true
        }
        if (e is ServerException) {
            val message = e.message.orEmpty().lowercase()
            if ("app check" in message || NON_TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message)) {
                return false
            }
            return TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message) ||
                TRANSIENT_SERVER_ERROR_PHRASES.any { phrase -> phrase in message }
        }
        return false
    }

    private suspend fun <T> runWithFallback(
        primary: GenerativeModel,
        fallback: GenerativeModel,
        block: suspend (GenerativeModel) -> T,
    ): T {
        try {
            return withTimeout(PRIMARY_TIMEOUT_MS) { block(primary) }
        } catch (e: TimeoutCancellationException) {
            currentCoroutineContext().ensureActive()
            Log.w(TAG, "Primary model timed out after ${PRIMARY_TIMEOUT_MS}ms; falling back to $FALLBACK_MODEL", e)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (!isTransientAiFailure(e)) {
                throw e
            }
            Log.w(TAG, "Primary model hit transient error; falling back to $FALLBACK_MODEL", e)
        }
        return withTimeout(FALLBACK_TIMEOUT_MS) { block(fallback) }
    }

    private fun buildContextBlock(snapshot: FinancialSnapshot, recentContext: String): String {
        val categoriesText = if (snapshot.topExpenseCategories.isEmpty()) {
            "Nicio cheltuială înregistrată."
        } else {
            snapshot.topExpenseCategories.joinToString("; ") { stat ->
                "${stat.category.label}: ${formatAmount(stat.amount, snapshot.currency)} (${(stat.percentage * 100).roundToInt()}%)"
            }
        }
        val exceededText = if (snapshot.exceededBudgets.isEmpty()) {
            "Niciun buget pe categorie depășit."
        } else {
            snapshot.exceededBudgets.joinToString("; ") { budget ->
                "${budget.category.label}: ${formatAmount(budget.spent, snapshot.currency)} din ${formatAmount(budget.monthlyLimit, snapshot.currency)}"
            }
        }

        return buildString {
            appendLine("SITUAȚIE FINANCIARĂ (${snapshot.monthLabel}):")
            appendLine("- Monedă: ${snapshot.currency}")
            appendLine("- Venituri totale: ${formatAmount(snapshot.totalIncome, snapshot.currency)}")
            appendLine("- Cheltuieli totale: ${formatAmount(snapshot.totalExpenses, snapshot.currency)}")
            appendLine("- Sold disponibil: ${formatAmount(snapshot.balance, snapshot.currency)}")
            appendLine("- Buget lunar total: ${formatAmount(snapshot.monthlyBudget, snapshot.currency)}")
            appendLine("- Rată de economisire: ${snapshot.savingsRatePercent}%")
            appendLine("- Cheltuieli recurente: ${formatAmount(snapshot.recurringExpensesTotal, snapshot.currency)}")
            appendLine("- Număr tranzacții luna curentă: ${snapshot.transactionCount}")
            appendLine("- Cheltuieli pe categorii: $categoriesText")
            appendLine("- Bugete depășite: $exceededText")
            if (snapshot.monthlyGoal.isNotBlank()) {
                appendLine("- OBIECTIVUL UTILIZATORULUI PENTRU ACEASTĂ LUNĂ: \"${snapshot.monthlyGoal}\" (evaluează progresul real față de acest obiectiv și oferă pași concreți pentru a-l atinge)")
            }
            if (recentContext.isNotBlank()) {
                appendLine("- Ultimele tranzacții:")
                appendLine(recentContext)
            }
        }
    }

    override suspend fun analyzeFinances(
        snapshot: FinancialSnapshot,
        recentContext: String,
    ): AiAnalysisResult {
        val prompt = buildString {
            appendLine(buildContextBlock(snapshot, recentContext))
            appendLine()
            appendLine(
                "Generează o analiză financiară completă în format JSON conform schemei. " +
                    (if (snapshot.monthlyGoal.isNotBlank()) {
                        "Ține cont explicit de obiectivul lunar al utilizatorului și include cel puțin o recomandare concretă pentru a-l atinge. "
                    } else "") +
                    "Dacă nu există încă tranzacții, oferă 3 sfaturi excelente de start pentru organizarea primului buget cu un scor neutru (ex: 70)."
            )
        }

        val jsonString = runWithFallback(
            primary = primaryAnalysisModel,
            fallback = fallbackAnalysisModel,
        ) { model ->
            val buffer = StringBuilder()
            model.generateContentStream(prompt).collect { chunk ->
                val delta = chunk.text
                if (!delta.isNullOrEmpty()) {
                    buffer.append(delta)
                }
            }
            buffer.toString()
        }

        if (jsonString.isBlank()) {
            throw IllegalStateException("Gemini a returnat un răspuns gol. Încearcă din nou.")
        }

        val json = JSONObject(jsonString)
        val healthScore = json.optInt("healthScore", 70).coerceIn(0, 100)
        val headline = json.optString("headline", "Analiză financiară actualizată")
        val summary = json.optString("summary", "")
        val insightsArray = json.optJSONArray("insights")
        val insights = buildList {
            if (insightsArray != null) {
                for (i in 0 until insightsArray.length()) {
                    val obj = insightsArray.optJSONObject(i) ?: continue
                    val sevName = obj.optString("severity", "TIP").uppercase()
                    val severity = InsightSeverity.entries.firstOrNull { it.name == sevName }
                        ?: InsightSeverity.TIP
                    add(
                        AiInsight(
                            id = UUID.randomUUID().toString(),
                            title = obj.optString("title", "Recomandare"),
                            description = obj.optString("description", ""),
                            impactLabel = obj.optString("impactLabel", "Optimizare buget"),
                            severity = severity,
                            isPlaceholder = false,
                        )
                    )
                }
            }
        }

        return AiAnalysisResult(
            healthScore = healthScore,
            headline = headline,
            summary = summary,
            insights = insights,
            isPlaceholder = false,
            requiresFirebaseNotice = false,
        )
    }

    override fun askAdvisorStream(
        question: String,
        history: List<AdvisorChatMessage>,
        snapshot: FinancialSnapshot,
        recentContext: String,
    ): Flow<String> = flow {
        val chatHistory = history
            .takeLast(10)
            .filter { it.text.isNotBlank() }
            .map { msg ->
                content(role = if (msg.isUser) "user" else "model") {
                    text(msg.text)
                }
            }

        val contextualPrompt = buildString {
            appendLine("[Context financiar actual al utilizatorului]")
            appendLine(buildContextBlock(snapshot, recentContext))
            appendLine()
            appendLine("Întrebarea utilizatorului: $question")
        }

        var emittedAny = false
        val finalText = try {
            withTimeout(PRIMARY_TIMEOUT_MS) {
                val chat = primaryChatModel.startChat(history = chatHistory)
                val buffer = StringBuilder()
                chat.sendMessageStream(contextualPrompt).collect { chunk ->
                    val delta = chunk.text
                    if (!delta.isNullOrEmpty()) {
                        emittedAny = true
                        buffer.append(delta)
                        emit(buffer.toString())
                    }
                }
                buffer.toString()
            }
        } catch (e: TimeoutCancellationException) {
            if (emittedAny) throw e
            currentCoroutineContext().ensureActive()
            Log.w(TAG, "Primary chat timed out; falling back to $FALLBACK_MODEL", e)
            withTimeout(FALLBACK_TIMEOUT_MS) {
                val chat = fallbackChatModel.startChat(history = chatHistory)
                val buffer = StringBuilder()
                chat.sendMessageStream(contextualPrompt).collect { chunk ->
                    val delta = chunk.text
                    if (!delta.isNullOrEmpty()) {
                        buffer.append(delta)
                        emit(buffer.toString())
                    }
                }
                buffer.toString()
            }
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (emittedAny || !isTransientAiFailure(e)) throw e
            Log.w(TAG, "Primary chat hit transient error; falling back to $FALLBACK_MODEL", e)
            withTimeout(FALLBACK_TIMEOUT_MS) {
                val chat = fallbackChatModel.startChat(history = chatHistory)
                val buffer = StringBuilder()
                chat.sendMessageStream(contextualPrompt).collect { chunk ->
                    val delta = chunk.text
                    if (!delta.isNullOrEmpty()) {
                        buffer.append(delta)
                        emit(buffer.toString())
                    }
                }
                buffer.toString()
            }
        }

        if (finalText.isBlank()) {
            throw IllegalStateException("Gemini nu a returnat niciun răspuns.")
        }
    }

    private val singleDraftSchema: Schema = Schema.obj(
        properties = mapOf(
            "title" to Schema.string(description = "Nume comerciant sau descriere scurtă în română"),
            "amount" to Schema.double(description = "Sumă pozitivă"),
            "type" to Schema.enumeration(values = listOf("EXPENSE", "INCOME")),
            "category" to Schema.enumeration(
                values = TransactionCategory.entries.map { it.name },
            ),
            "wallet" to Schema.enumeration(values = listOf("MAIN", "MEAL_VOUCHERS")),
            "dateOffsetDays" to Schema.integer(description = "0 = azi, -1 = ieri, etc."),
            "note" to Schema.string(description = "Scurtă notiță opțională"),
        ),
        optionalProperties = listOf("note", "dateOffsetDays"),
    )

    private val batchCategorySchema: Schema = Schema.obj(
        properties = mapOf(
            "items" to Schema.array(
                items = Schema.obj(
                    properties = mapOf(
                        "index" to Schema.integer(),
                        "category" to Schema.enumeration(values = TransactionCategory.entries.map { it.name }),
                    ),
                ),
            ),
        ),
    )

    private fun draftConfig(level: ThinkingLevel) = generationConfig {
        responseMimeType = "application/json"
        responseSchema = singleDraftSchema
        maxOutputTokens = 2048
        thinkingConfig = thinkingConfig { thinkingLevel = level }
    }

    private fun batchConfig(level: ThinkingLevel) = generationConfig {
        responseMimeType = "application/json"
        responseSchema = batchCategorySchema
        maxOutputTokens = 4096
        thinkingConfig = thinkingConfig { thinkingLevel = level }
    }

    private val primaryDraftModel: GenerativeModel by lazy {
        Firebase.ai.generativeModel(
            modelName = PRIMARY_MODEL,
            generationConfig = draftConfig(ThinkingLevel.LOW),
        )
    }

    private val fallbackDraftModel: GenerativeModel by lazy {
        Firebase.ai.generativeModel(
            modelName = FALLBACK_MODEL,
            generationConfig = draftConfig(ThinkingLevel.MINIMAL),
        )
    }

    private val primaryBatchModel: GenerativeModel by lazy {
        Firebase.ai.generativeModel(
            modelName = PRIMARY_MODEL,
            generationConfig = batchConfig(ThinkingLevel.LOW),
        )
    }

    private val fallbackBatchModel: GenerativeModel by lazy {
        Firebase.ai.generativeModel(
            modelName = FALLBACK_MODEL,
            generationConfig = batchConfig(ThinkingLevel.MINIMAL),
        )
    }

    private fun scaleBitmapSafely(bitmap: Bitmap, maxDim: Int = 1400): Bitmap {
        val w = bitmap.width
        val h = bitmap.height
        val largest = maxOf(w, h)
        if (largest <= maxDim) return bitmap
        val ratio = maxDim.toFloat() / largest.toFloat()
        val newW = (w * ratio).roundToInt().coerceAtLeast(1)
        val newH = (h * ratio).roundToInt().coerceAtLeast(1)
        return Bitmap.createScaledBitmap(bitmap, newW, newH, true)
    }

    override suspend fun extractReceiptTransaction(bitmap: Bitmap, currency: String): ParsedDraftTransaction {
        val safeBitmap = scaleBitmapSafely(bitmap)
        val prompt = content {
            image(safeBitmap)
            text(
                "Extrage datele principale din acest bon fiscal sau factură (monedă implicită: $currency). " +
                    "Dacă pare bon alimentar/supermarket/restaurant/plată cu tichete de masă, setează wallet='MEAL_VOUCHERS' doar dacă menționează explicit tichete/bonuri/card de masă, altfel 'MAIN'. " +
                    "Returnează JSON strict conform schemei."
            )
        }
        val jsonString = runWithFallback(primaryDraftModel, fallbackDraftModel) { model ->
            val buf = StringBuilder()
            model.generateContentStream(prompt).collect { chunk ->
                buf.append(chunk.text.orEmpty())
            }
            buf.toString()
        }
        if (jsonString.isBlank()) throw IllegalStateException("Nu am putut citi datele de pe bon.")
        return parseDraftJson(jsonString, TransactionSource.RECEIPT)
    }

    override suspend fun parseNaturalLanguageExpense(input: String, currency: String): ParsedDraftTransaction {
        val prompt = "Interpretează următoarea notă financiară în limba română (monedă: $currency): \"$input\". " +
            "Dacă menționează bonuri de masă, tichete de masă sau card de masă, setează wallet='MEAL_VOUCHERS', altfel 'MAIN'. " +
            "Returnează JSON strict conform schemei."
        val jsonString = runWithFallback(primaryDraftModel, fallbackDraftModel) { model ->
            val buf = StringBuilder()
            model.generateContentStream(prompt).collect { chunk ->
                buf.append(chunk.text.orEmpty())
            }
            buf.toString()
        }
        if (jsonString.isBlank()) throw IllegalStateException("Nu am putut interpreta textul.")
        return parseDraftJson(jsonString, TransactionSource.VOICE)
    }

    override suspend fun categorizeBatch(items: List<ParsedDraftTransaction>): List<ParsedDraftTransaction> {
        if (items.isEmpty()) return items
        val chunk = items.take(60)
        val listText = chunk.mapIndexed { idx, item ->
            "$idx | ${item.type.name} | ${item.amount} | ${item.title}"
        }.joinToString("\n")
        val prompt = "Clasifică fiecare tranzacție bancară de mai jos în cea mai potrivită categorie Smart Money:\n$listText"
        val jsonString = runWithFallback(primaryBatchModel, fallbackBatchModel) { model ->
            val buf = StringBuilder()
            model.generateContentStream(prompt).collect { c ->
                buf.append(c.text.orEmpty())
            }
            buf.toString()
        }
        if (jsonString.isBlank()) return items
        val obj = JSONObject(jsonString)
        val arr = obj.optJSONArray("items") ?: JSONArray()
        val overrides = mutableMapOf<Int, TransactionCategory>()
        for (i in 0 until arr.length()) {
            val row = arr.optJSONObject(i) ?: continue
            val idx = row.optInt("index", -1)
            val catRaw = row.optString("category", "")
            val cat = TransactionCategory.entries.firstOrNull { it.name == catRaw }
            if (idx in chunk.indices && cat != null) {
                overrides[idx] = cat
            }
        }
        return items.mapIndexed { idx, item ->
            val cat = overrides[idx]
            if (cat != null && cat.type == item.type) item.copy(category = cat) else item
        }
    }

    private fun parseDraftJson(rawJson: String, source: TransactionSource): ParsedDraftTransaction {
        val json = JSONObject(rawJson)
        val typeRaw = json.optString("type", "EXPENSE")
        val type = if (typeRaw == "INCOME") TransactionType.INCOME else TransactionType.EXPENSE
        val cat = TransactionCategory.fromName(json.optString("category", ""), type)
        val wallet = WalletType.fromName(json.optString("wallet", "MAIN"))
        val offsetDays = json.optInt("dateOffsetDays", 0).coerceIn(-365, 30)
        val ts = System.currentTimeMillis() + (offsetDays * 86_400_000L)
        return ParsedDraftTransaction(
            title = json.optString("title", "Tranzacție").trim().ifBlank { "Tranzacție" }.take(120),
            amount = json.optDouble("amount", 0.0).coerceAtLeast(0.01),
            type = type,
            category = cat,
            note = json.optString("note", "").trim().take(500),
            timestamp = ts,
            source = source,
            wallet = wallet,
        )
    }
}
