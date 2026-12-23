/* Local-only persistence, Web Crypto PBKDF2 hashing, and WebAuthn Face ID / Touch ID */
window.SmartStorage = (() => {
  const KEYS = {
    tx: 'sm_transactions_v1',
    budgets: 'sm_budgets_v1',
    prefs: 'sm_preferences_v1',
    profile: 'sm_profile_v1',
    geminiKey: 'sm_gemini_key_v1',
  };

  const DEFAULT_PREFS = {
    monthlyBudget: 4000,
    currency: 'RON',
    themeMode: 'dark', // dark | light | system
    accentPalette: 'emerald', // emerald | sapphire | obsidian | gold | ruby | copper | custom
    customAccentHex: '#3ED6A0',
    heroCardStyle: 'emerald', // emerald | obsidian | gold
    liquidGlassEnabled: true,
    glassIntensity: 0.65,
  };

  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJson(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function bufToB64(buf) {
    const bytes = new Uint8Array(buf);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin);
  }

  function b64ToBuf(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  async function hashPassword(password, saltB64) {
    const salt = saltB64 ? b64ToBuf(saltB64) : crypto.getRandomValues(new Uint8Array(16)).buffer;
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      keyMaterial,
      256
    );
    return {
      salt: bufToB64(salt),
      hash: bufToB64(bits),
    };
  }

  function constantTimeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
  }

  async function isBiometricSupported() {
    if (!window.PublicKeyCredential || !navigator.credentials) return false;
    try {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    } catch {
      return false;
    }
  }

  async function registerBiometricPasskey(displayName, email) {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = crypto.getRandomValues(new Uint8Array(16));
    const credential = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: 'Smart Money' },
        user: {
          id: userId,
          name: email || 'user@smartmoney.local',
          displayName: displayName || 'Smart Money',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 },
          { type: 'public-key', alg: -257 },
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
        },
        timeout: 60000,
      },
    });
    return bufToB64(credential.rawId);
  }

  async function verifyBiometricPasskey(credentialIdB64) {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [{
          type: 'public-key',
          id: b64ToBuf(credentialIdB64),
          transports: ['internal'],
        }],
        userVerification: 'required',
        timeout: 60000,
      },
    });
    return true;
  }

  return {
    DEFAULT_PREFS,
    getTransactions: () => readJson(KEYS.tx, []),
    saveTransactions: (list) => writeJson(KEYS.tx, list),
    getBudgets: () => readJson(KEYS.budgets, {}),
    saveBudgets: (map) => writeJson(KEYS.budgets, map),
    getPreferences: () => ({ ...DEFAULT_PREFS, ...readJson(KEYS.prefs, {}) }),
    savePreferences: (prefs) => writeJson(KEYS.prefs, prefs),
    getProfile: () => readJson(KEYS.profile, null),
    saveProfile: (profile) => writeJson(KEYS.profile, profile),
    getGeminiKey: () => localStorage.getItem(KEYS.geminiKey) || '',
    saveGeminiKey: (key) => {
      if (key && key.trim()) localStorage.setItem(KEYS.geminiKey, key.trim());
      else localStorage.removeItem(KEYS.geminiKey);
    },
    async createProfile({ displayName, email, password, biometricEnabled, biometricPreference }) {
      const { salt, hash } = await hashPassword(password);
      let credentialId = null;
      if (biometricEnabled) {
        try {
          credentialId = await registerBiometricPasskey(displayName, email);
        } catch {
          credentialId = null;
          biometricEnabled = false;
        }
      }
      const profile = {
        displayName: displayName.trim(),
        email: email.trim(),
        passwordSalt: salt,
        passwordHash: hash,
        biometricEnabled,
        biometricPreference: biometricPreference || 'any',
        credentialId,
        createdAt: Date.now(),
      };
      writeJson(KEYS.profile, profile);
      return profile;
    },
    async verifyPassword(password) {
      const profile = readJson(KEYS.profile, null);
      if (!profile) return false;
      const { hash } = await hashPassword(password, profile.passwordSalt);
      return constantTimeEqual(hash, profile.passwordHash);
    },
    isBiometricSupported,
    registerBiometricPasskey,
    verifyBiometricPasskey,
    exportBackup() {
      return JSON.stringify({
        app: 'Smart Money',
        exportedAt: new Date().toISOString(),
        transactions: readJson(KEYS.tx, []),
        budgets: readJson(KEYS.budgets, {}),
        preferences: readJson(KEYS.prefs, DEFAULT_PREFS),
      }, null, 2);
    },
    importBackup(jsonText) {
      const data = JSON.parse(jsonText);
      if (Array.isArray(data.transactions)) writeJson(KEYS.tx, data.transactions);
      if (data.budgets && typeof data.budgets === 'object') writeJson(KEYS.budgets, data.budgets);
      if (data.preferences && typeof data.preferences === 'object') {
        writeJson(KEYS.prefs, { ...DEFAULT_PREFS, ...data.preferences });
      }
    },
    clearAllData() {
      localStorage.removeItem(KEYS.tx);
      localStorage.removeItem(KEYS.budgets);
    },
  };
})();
