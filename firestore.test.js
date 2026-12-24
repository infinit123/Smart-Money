const {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} = require("@firebase/rules-unit-testing");
const { test, before, after, beforeEach } = require("node:test");
const fs = require("node:fs");

let testEnv;
const PROJECT_ID = process.env.GCP_PROJECT || "demo-no-project";
const ALICE_UID = "alice_123";
const BOB_UID = "bob_456";

const [emulatorHost, emulatorPortStr] = (process.env.FIRESTORE_EMULATOR_HOST || "127.0.0.1:8085").split(":");
const emulatorPort = parseInt(emulatorPortStr, 10);

before(async () => {
  const rules = fs.readFileSync("./firestore.rules", "utf8");
  testEnv = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules,
      host: emulatorHost,
      port: emulatorPort,
    },
  });
});

after(async () => {
  if (testEnv) await testEnv.cleanup();
});

beforeEach(async () => {
  if (testEnv) await testEnv.clearFirestore();
});

test("Unauthenticated users are denied all access", async () => {
  const unauthDb = testEnv.unauthenticatedContext().firestore();
  await assertFails(unauthDb.collection(`users/${ALICE_UID}/transactions`).get());
  await assertFails(
    unauthDb.doc(`users/${ALICE_UID}/transactions/tx-1`).set({
      syncId: "tx-1",
      userId: ALICE_UID,
      title: "Coffee",
      amount: 15,
      type: "EXPENSE",
      category: "FOOD",
      timestamp: Date.now(),
      source: "MANUAL",
      createdAt: new Date(Date.now() - 1000),
      updatedAt: new Date(Date.now() - 1000),
    })
  );
});

test("Owner can create, update, list, and soft-delete transactions; cross-user blocked", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const now = new Date(Date.now() - 5000);

  await assertSucceeds(
    aliceDb.doc(`users/${ALICE_UID}/transactions/tx-1`).set({
      syncId: "tx-1",
      userId: ALICE_UID,
      title: "Cafea de dimineata",
      amount: 18.5,
      type: "EXPENSE",
      category: "FOOD",
      note: "Latte",
      timestamp: Date.now() - 1000,
      source: "VOICE",
      wallet: "MEAL_VOUCHERS",
      createdAt: now,
      updatedAt: now,
    })
  );

  await assertSucceeds(aliceDb.collection(`users/${ALICE_UID}/transactions`).get());
  await assertFails(bobDb.collection(`users/${ALICE_UID}/transactions`).get());
  await assertFails(bobDb.doc(`users/${ALICE_UID}/transactions/tx-1`).get());
  await assertFails(
    bobDb.doc(`users/${ALICE_UID}/transactions/tx-1`).update({
      title: "Hijack",
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  await assertSucceeds(
    aliceDb.doc(`users/${ALICE_UID}/transactions/tx-1`).update({
      title: "Cafea + croissant",
      amount: 28,
      deletedAt: Date.now(),
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Reject ghost field, invalid amount, future timestamp, and immutable createdAt change
  await assertFails(
    aliceDb.doc(`users/${ALICE_UID}/transactions/tx-2`).set({
      syncId: "tx-2",
      userId: ALICE_UID,
      title: "Ghost",
      amount: 10,
      type: "EXPENSE",
      category: "FOOD",
      timestamp: Date.now(),
      source: "MANUAL",
      isAdmin: true,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(
    aliceDb.doc(`users/${ALICE_UID}/transactions/tx-1`).update({
      createdAt: new Date(Date.now() - 500),
      updatedAt: new Date(Date.now() - 500),
    })
  );
  await assertFails(
    aliceDb.doc(`users/${ALICE_UID}/transactions/tx-3`).set({
      syncId: "tx-3",
      userId: ALICE_UID,
      title: "Future",
      amount: 10,
      type: "EXPENSE",
      category: "FOOD",
      timestamp: Date.now(),
      source: "MANUAL",
      createdAt: new Date(Date.now() + 60000),
      updatedAt: new Date(Date.now() + 60000),
    })
  );
});

test("Recurring rules, savings goals, category budgets, and preferences enforce schema and isolation", async () => {
  const aliceDb = testEnv.authenticatedContext(ALICE_UID).firestore();
  const bobDb = testEnv.authenticatedContext(BOB_UID).firestore();
  const now = new Date(Date.now() - 5000);

  await assertSucceeds(
    aliceDb.doc(`users/${ALICE_UID}/recurringRules/rule-1`).set({
      syncId: "rule-1",
      userId: ALICE_UID,
      title: "Netflix",
      amount: 60,
      type: "EXPENSE",
      category: "ENTERTAINMENT",
      frequency: "MONTHLY",
      dayOfMonth: 15,
      nextDueAt: Date.now() + 86400000,
      autoCreate: true,
      remindDaysBefore: 2,
      active: true,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    aliceDb.doc(`users/${ALICE_UID}/savingsGoals/goal-1`).set({
      syncId: "goal-1",
      userId: ALICE_UID,
      title: "Vacanta Grecia",
      targetAmount: 5000,
      currentAmount: 1200,
      targetDate: Date.now() + 864000000,
      accentKey: "EMERALD",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    aliceDb.doc(`users/${ALICE_UID}/categoryBudgets/FOOD`).set({
      userId: ALICE_UID,
      category: "FOOD",
      monthlyLimit: 1200,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    aliceDb.doc(`users/${ALICE_UID}/settings/preferences`).set({
      userId: ALICE_UID,
      monthlyBudget: 4500,
      currency: "RON",
      themeMode: "DARK",
      accentPalette: "EMERALD",
      heroCardStyle: "CUSTOM",
      customHeroHex: "#0A5E42",
      liquidGlassEnabled: true,
      glassIntensity: 0.65,
      effectsEnabled: true,
      soundsEnabled: false,
      voucherCardStyle: "AMBER",
      voucherCustomHex: "#B57618",
      voucherDefaultValue: 40,
      voucherDefaultDays: 21,
      voucherLoadDay: 10,
      voucherMonthlyTarget: 800,
      themePreset: "WINTER_AURORA",
      customBgHex: "#081216",
      customSurfaceHex: "#0F1D23",
      customGoldHex: "#EAC26E",
      ambientStyle: "AURORA",
      fontStyle: "IOS",
      textScale: 1.0,
      cornerStyle: "BALANCED",
      cardDensity: "NORMAL",
      dockStyle: "CAPSULE",
      homeCardOrder: "vouchers,investments,quick_actions,ai_pulse,budget,top_cats,recent",
      hiddenHomeCards: "",
      snowEnabled: true,
      snowIntensity: "MEDIUM",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    aliceDb.doc(`users/${ALICE_UID}/settings/profile`).set({
      userId: ALICE_UID,
      displayName: "Vinti Marius",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    aliceDb.doc(`users/${ALICE_UID}/settings/aiConfig`).set({
      userId: ALICE_UID,
      apiKey: "test-gemini-key",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    aliceDb.doc(`users/${ALICE_UID}/settings/investmentProfile`).set({
      userId: ALICE_UID,
      riskProfile: "BALANCED",
      horizon: "LONG",
      goalType: "GROWTH",
      monthlyContribution: 1200,
      useAutoContribution: true,
      initialCapital: 5000,
      emergencyMonthsTarget: 6,
      currentEmergencyFund: 8000,
      annualInflationPct: 5.5,
      includeShortTerm: true,
      projectionYears: 15,
      completedStepsCsv: "step-emergency,step-dca",
      customObjective: "Vreau venit pasiv si avans apartament",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    aliceDb.doc(`users/${ALICE_UID}/settings/investmentProfile`).update({
      riskProfile: "GROWTH",
      monthlyContribution: 1500,
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertFails(
    aliceDb.doc(`users/${ALICE_UID}/settings/investmentProfile`).update({
      riskProfile: "CRYPTO_YOLO",
      updatedAt: new Date(Date.now() - 1000),
    })
  );
  await assertSucceeds(
    aliceDb.doc(`users/${ALICE_UID}/monthlyGoals/2026-12`).set({
      userId: ALICE_UID,
      monthKey: "2026-12",
      goalText: "Economisesc 1000 RON luna aceasta",
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertSucceeds(
    aliceDb.doc(`users/${ALICE_UID}/monthlyGoals/2026-12`).update({
      goalText: "Economisesc 1200 RON",
      updatedAt: new Date(Date.now() - 1000),
    })
  );

  // Reject wrong docId for settings and invalid monthKey format
  await assertFails(
    aliceDb.doc(`users/${ALICE_UID}/settings/other`).set({
      userId: ALICE_UID,
      monthlyBudget: 4500,
      currency: "RON",
      themeMode: "DARK",
      accentPalette: "EMERALD",
      heroCardStyle: "EMERALD",
      liquidGlassEnabled: true,
      glassIntensity: 0.65,
      createdAt: now,
      updatedAt: now,
    })
  );
  await assertFails(
    aliceDb.doc(`users/${ALICE_UID}/monthlyGoals/invalid-month`).set({
      userId: ALICE_UID,
      monthKey: "invalid-month",
      goalText: "Test",
      createdAt: now,
      updatedAt: now,
    })
  );
  // Cross-user read/write denied
  await assertFails(bobDb.doc(`users/${ALICE_UID}/savingsGoals/goal-1`).get());
  await assertFails(bobDb.doc(`users/${ALICE_UID}/settings/preferences`).get());
  await assertFails(bobDb.doc(`users/${ALICE_UID}/settings/profile`).get());
  await assertFails(bobDb.doc(`users/${ALICE_UID}/settings/aiConfig`).get());
  await assertFails(bobDb.doc(`users/${ALICE_UID}/settings/investmentProfile`).get());
  await assertFails(bobDb.doc(`users/${ALICE_UID}/monthlyGoals/2026-12`).get());
});
