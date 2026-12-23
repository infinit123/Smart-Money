package com.example.data.ai

import android.util.Log
import com.example.model.AdvisorChatMessage
import com.example.model.AiAnalysisResult
import com.example.model.AiInsight
import com.example.model.FinancialSnapshot
import com.example.model.InsightSeverity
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
}
