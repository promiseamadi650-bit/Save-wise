// Save Wise — secure client-side app
// Supabase publishable/anon key is intended for browser use. NEVER put a service-role key here.

const CONFIG_URL = "savewise_supabase_url";
const CONFIG_KEY = "savewise_supabase_publishable_key";
let supabaseClient;
let currentUser;
let pinVerified = false;

const $ = (id) => document.getElementById(id);
const show = (id) => $(id).classList.remove("hidden");
const hide = (id) => $(id).classList.add("hidden");

function message(id, text, error = false) {
  const el = $(id);
  el.textContent = text || "";
  el.classList.toggle("error", error);
  el.classList.toggle("success", !error && Boolean(text));
}
function money(value) {
  return new Intl.NumberFormat("en-NG", {
    style: "currency", currency: "NGN", maximumFractionDigits: 2
  }).format(Number(value || 0));
}
function validPin(pin) { return /^\d{6}$/.test(pin); }

function loadConfig() {
  const url = localStorage.getItem(CONFIG_URL);
  const key = localStorage.getItem(CONFIG_KEY);
  if (!url || !key) return false;
  supabaseClient = window.supabase.createClient(url, key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  return true;
}
function saveConfig() {
  const url = $("projectUrl").value.trim().replace(/\/$/, "");
  const key = $("publishableKey").value.trim();
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url)) {
    return message("setupMessage", "Enter your valid Supabase project URL.", true);
  }
  if (!key) return message("setupMessage", "Enter your Supabase publishable (anon) key.", true);
  localStorage.setItem(CONFIG_URL, url);
  localStorage.setItem(CONFIG_KEY, key);
  location.reload();
}
function showAuth() {
  pinVerified = false;
  hide("dashboard"); hide("pinGate"); show("auth");
  show("phoneStep"); hide("otpStep");
  $("logout").classList.add("hidden");
  message("authMessage", "");
}
async function init() {
  if (!loadConfig()) {
    show("setup"); hide("auth"); hide("dashboard"); hide("pinGate");
    $("saveConfig").addEventListener("click", saveConfig);
    return;
  }
  hide("setup");
  const { data: { session }, error } = await supabaseClient.auth.getSession();
  if (error) console.error(error);
  if (session) {
    currentUser = session.user;
    await enterPinFlow();
  } else showAuth();

  supabaseClient.auth.onAuthStateChange(async (_event, session) => {
    currentUser = session?.user || null;
    if (!currentUser) showAuth();
    else await enterPinFlow();
  });
}
async function sendOtp() {
  const phone = $("phone").value.trim();
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) {
    return message("authMessage", "Use international format, e.g. +2348012345678.", true);
  }
  message("authMessage", "Sending verification code…");
  const { error } = await supabaseClient.auth.signInWithOtp({ phone });
  if (error) return message("authMessage", error.message, true);
  hide("phoneStep"); show("otpStep");
  message("authMessage", "Code sent. Check your SMS messages.");
}
async function verifyOtp() {
  const phone = $("phone").value.trim();
  const token = $("otp").value.trim();
  if (!token) return message("authMessage", "Enter the SMS verification code.", true);
  message("authMessage", "Verifying…");
  const { error } = await supabaseClient.auth.verifyOtp({ phone, token, type: "sms" });
  if (error) message("authMessage", error.message, true);
}
async function enterPinFlow() {
  hide("auth"); hide("dashboard"); show("pinGate");
  $("pinEntry").value = "";
  $("newPin").value = ""; $("confirmPin").value = "";
  message("pinMessage", "Checking your security PIN…");
  const { data, error } = await supabaseClient.rpc("has_security_pin");
  if (error) return message("pinMessage", `Security setup error: ${error.message}. Run supabase-schema.sql in Supabase SQL Editor.`, true);
  if (data === true) {
    show("existingPin"); hide("createPin");
    message("pinMessage", "Enter your 6-digit PIN to unlock Save Wise.");
  } else {
    hide("existingPin"); show("createPin");
    message("pinMessage", "Create a private 6-digit PIN for this account.");
  }
}
async function createPin() {
  const pin = $("newPin").value;
  const confirm = $("confirmPin").value;
  if (!validPin(pin)) return message("pinMessage", "Your PIN must contain exactly 6 digits.", true);
  if (pin !== confirm) return message("pinMessage", "The PINs do not match.", true);
  message("pinMessage", "Securing your PIN…");
  const { error } = await supabaseClient.rpc("set_security_pin", { p_pin: pin });
  if (error) return message("pinMessage", error.message, true);
  unlockDashboard();
}
async function verifyPin() {
  const pin = $("pinEntry").value;
  if (!validPin(pin)) return message("pinMessage", "Enter all 6 digits.", true);
  message("pinMessage", "Checking PIN…");
  const { data, error } = await supabaseClient.rpc("verify_security_pin", { p_pin: pin });
  if (error) return message("pinMessage", error.message, true);
  if (data !== true) {
    $("pinEntry").value = "";
    return message("pinMessage", "Incorrect PIN. Try again or reset it using phone verification.", true);
  }
  unlockDashboard();
}
function unlockDashboard() {
  pinVerified = true;
  hide("pinGate"); hide("auth"); show("dashboard");
  $("logout").classList.remove("hidden");
  $("userInfo").textContent = currentUser?.phone ? `Signed in as ${currentUser.phone}` : "";
  message("recordMessage", "");
  loadRecords();
}
async function resetPin() {
  // Signing out forces a fresh phone OTP before a new PIN can be created.
  const ok = confirm("Reset your PIN? You will need access to your phone to receive a new SMS code.");
  if (!ok) return;
  await supabaseClient.auth.signOut();
}
async function logout() {
  pinVerified = false;
  await supabaseClient.auth.signOut();
  // Keep the project configuration on this device.
}
async function loadRecords() {
  if (!currentUser || !pinVerified) return;
  const { data, error } = await supabaseClient.from("transactions")
    .select("id,type,amount,note,created_at")
    .eq("user_id", currentUser.id)
    .order("created_at", { ascending: false }).limit(100);
  if (error) return message("recordMessage", error.message, true);

  const records = data || [];
  let deposits = 0, withdrawals = 0;
  for (const record of records) {
    if (record.type === "deposit") deposits += Number(record.amount);
    else withdrawals += Number(record.amount);
  }
  $("balance").textContent = money(deposits - withdrawals);
  $("deposits").textContent = money(deposits);
  $("withdrawals").textContent = money(withdrawals);

  const history = $("history");
  history.replaceChildren();
  if (!records.length) {
    const p = document.createElement("p");
    p.className = "hint"; p.textContent = "Your records will appear here.";
    history.append(p); return;
  }
  for (const record of records) {
    const row = document.createElement("article");
    row.className = "historyrow";
    const left = document.createElement("div");
    const amount = document.createElement("strong");
    const isDeposit = record.type === "deposit";
    amount.className = isDeposit ? "plus" : "minus";
    amount.textContent = `${isDeposit ? "+" : "−"}${money(record.amount)}`;
    const detail = document.createElement("small");
    const when = new Date(record.created_at).toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" });
    detail.textContent = `${record.note || (isDeposit ? "Deposit" : "Withdrawal")} · ${when}`;
    left.append(amount, detail); row.append(left); history.append(row);
  }
}
async function addRecord() {
  if (!currentUser || !pinVerified) return;
  const type = $("kind").value;
  const amount = Number($("amount").value);
  const note = $("note").value.trim();
  if (!Number.isFinite(amount) || amount <= 0 || amount > 999999999) {
    return message("recordMessage", "Enter a valid amount greater than zero.", true);
  }
  message("recordMessage", "Saving record…");
  const { error } = await supabaseClient.from("transactions").insert({
    user_id: currentUser.id, type, amount, note: note || null
  });
  if (error) return message("recordMessage", error.message, true);
  $("amount").value = ""; $("note").value = "";
  message("recordMessage", "Record saved.");
  await loadRecords();
}

document.addEventListener("DOMContentLoaded", () => {
  $("sendOtp").addEventListener("click", sendOtp);
  $("verifyOtp").addEventListener("click", verifyOtp);
  $("backPhone").addEventListener("click", () => {
    hide("otpStep"); show("phoneStep"); message("authMessage", "");
  });
  $("createPinButton").addEventListener("click", createPin);
  $("unlockButton").addEventListener("click", verifyPin);
  $("resetPin").addEventListener("click", resetPin);
  $("logout").addEventListener("click", logout);
  $("addRecord").addEventListener("click", addRecord);
  $("refresh").addEventListener("click", loadRecords);
  $("pinEntry").addEventListener("keydown", (e) => { if (e.key === "Enter") verifyPin(); });
  $("confirmPin").addEventListener("keydown", (e) => { if (e.key === "Enter") createPin(); });
  init();
});
