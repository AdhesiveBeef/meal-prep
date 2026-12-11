import {
  buildRequest, cleanName, cleanTranscript, defaultAppliances, nameKey, parseIngredients,
  readKitchen, readResponse, responseSchema, systemPrompt, uniqueNames,
} from "./kitchen.mjs";

const $ = (id) => document.getElementById(id);
const storageKey = "meal-prep:v1";
const modelOptions = {
  expectedInputs: [{ type: "text", languages: ["en"] }],
  expectedOutputs: [{ type: "text", languages: ["en"] }],
  initialPrompts: [{ role: "system", content: systemPrompt }],
};
let kitchen = readKitchen();
let recipes = [];
let recent = [];
let messages = [];
let ideasVersion = "";
let pendingFallback = null;
let activeGeneration = null;
let availability = globalThis.LanguageModel?.availability ? "checking" : "unavailable";
let ingredientToEdit = "";

function setStatus(id, text, error = false) {
  $(id).textContent = text;
  $(id).dataset.error = String(error);
}

function element(tag, text = "", className = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function actionButton(text, label, className, handler) {
  const button = element("button", text, className);
  button.type = "button";
  button.setAttribute("aria-label", label);
  button.addEventListener("click", handler);
  return button;
}

function noteStorageIssue() {
  document.querySelector(".site-footer span").textContent =
    "Browser storage is unavailable. Changes are kept until this page closes.";
}

try {
  kitchen = readKitchen(JSON.parse(localStorage.getItem(storageKey) ?? "null"));
} catch {
  noteStorageIssue();
}

const kitchenSignature = () => JSON.stringify(kitchen);

function saveKitchen() {
  try {
    localStorage.setItem(storageKey, kitchenSignature());
  } catch {
    noteStorageIssue();
  }
  renderKitchen();
  renderStale();
  if (pendingFallback) {
    prepareFallback(pendingFallback.action, pendingFallback.question);
  }
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function renderKitchen() {
  renderPantry();
  renderAppliances();
  renderPreferences();
  if (!recipes.length) renderRecipes();
}

function renderPantry() {
  const query = nameKey($("pantry-search").value);
  const items = kitchen.ingredients.filter((item) => nameKey(item).includes(query))
    .sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
  $("pantry-count").textContent = plural(kitchen.ingredients.length, "item");
  $("pantry-items-section").hidden = !kitchen.ingredients.length;
  $("pantry-no-matches").hidden = Boolean(items.length);
  $("pantry-items").replaceChildren(...items.map((item) => {
    const row = element("li");
    row.append(
      actionButton(item, `Edit ${item}`, "text-button", () => openIngredient(item)),
      actionButton("×", `Remove ${item}`, "remove", () => {
        kitchen.ingredients = kitchen.ingredients.filter((value) => value !== item);
        saveKitchen();
        ($("pantry-items-section").hidden ? $("pantry-input") : $("pantry-search")).focus();
        setStatus("pantry-status", `Removed ${item}.`);
      }),
    );
    return row;
  }));
}

function renderAppliances() {
  const custom = uniqueNames([...kitchen.customAppliances, ...kitchen.appliances])
    .filter((name) => !defaultAppliances.some((value) => nameKey(value) === nameKey(name)));
  const selected = new Set(kitchen.appliances.map(nameKey));
  $("appliance-count").textContent = `${selected.size} selected`;
  $("appliance-items").replaceChildren(...[...defaultAppliances, ...custom].map((name) => {
    const key = nameKey(name);
    const button = actionButton(name, name, "appliance", () => {
      kitchen.appliances = selected.has(key)
        ? kitchen.appliances.filter((value) => nameKey(value) !== key)
        : [...kitchen.appliances, name];
      saveKitchen();
      [...$("appliance-items").children].find((item) => item.textContent === name)?.focus();
      setStatus("appliance-status", "");
    });
    button.setAttribute("aria-pressed", String(selected.has(key)));
    return button;
  }));
}

function renderPreferences() {
  $("preference-items").replaceChildren(...kitchen.preferences.map((preference) => {
    const row = element("li");
    row.append(element("span", preference), actionButton("×", `Remove preference ${preference}`, "remove", () => {
      kitchen.preferences = kitchen.preferences.filter((item) => item !== preference);
      saveKitchen();
      $("preference-input").focus();
      setStatus("preference-status", "Preference removed.");
    }));
    return row;
  }));
}

function openIngredient(name) {
  ingredientToEdit = name;
  $("edit-input").value = name;
  setStatus("edit-status", "");
  $("ingredient-dialog").showModal();
  $("edit-input").select();
}

$("pantry-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (activeRecognition) {
    setStatus("pantry-status", "Stop the mic and review the transcript before saving.");
    return;
  }
  const batch = parseIngredients($("pantry-input").value);
  if (!batch.length) {
    setStatus("pantry-status", "Enter at least one ingredient.", true);
    $("pantry-input").focus();
    return;
  }
  if (batch.some((item) => item.length > 80)) {
    setStatus("pantry-status", "Keep each ingredient name under 81 characters. Use commas to separate items.", true);
    return;
  }
  const previousCount = kitchen.ingredients.length;
  kitchen.ingredients = uniqueNames([...kitchen.ingredients, ...batch]);
  const added = kitchen.ingredients.length - previousCount;
  $("pantry-input").value = "";
  $("pantry-search").value = "";
  saveKitchen();
  $("pantry-input").focus();
  setStatus("pantry-status", added ? `Added ${plural(added, "ingredient")}.` : "Those ingredients are already in your pantry.");
});

$("pantry-search").addEventListener("input", renderPantry);
$("edit-cancel").addEventListener("click", () => $("ingredient-dialog").close());
$("edit-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = cleanName($("edit-input").value);
  if (!name) {
    setStatus("edit-status", "Enter an ingredient name.", true);
    return;
  }
  if (/[;,]/u.test(name) || kitchen.ingredients.some((item) => item !== ingredientToEdit && nameKey(item) === nameKey(name))) {
    setStatus("edit-status", "Enter one name that isn’t already in your pantry.", true);
    return;
  }
  kitchen.ingredients = kitchen.ingredients.map((item) => item === ingredientToEdit ? name : item);
  $("ingredient-dialog").close();
  saveKitchen();
  [...$("pantry-items").querySelectorAll(".text-button")].find((button) => button.textContent === name)?.focus();
  setStatus("pantry-status", `Saved ${name}.`);
});

$("appliance-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const name = cleanName($("appliance-input").value);
  if (!name) {
    setStatus("appliance-status", "Enter an appliance name.", true);
    return;
  }
  const known = [...defaultAppliances, ...kitchen.customAppliances].find((item) => nameKey(item) === nameKey(name));
  if (!known) kitchen.customAppliances.push(name);
  kitchen.appliances = uniqueNames([...kitchen.appliances, known ?? name]);
  $("appliance-input").value = "";
  saveKitchen();
  setStatus("appliance-status", `Selected ${known ?? name}.`);
});

function rememberPreference(value) {
  const preference = cleanName(value);
  if (!preference || preference.length > 180) return false;
  kitchen.preferences = uniqueNames([...kitchen.preferences, preference]);
  saveKitchen();
  setStatus("preference-status", "Preference saved.");
  return true;
}

$("preference-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (rememberPreference($("preference-input").value)) {
    $("preference-input").value = "";
  } else {
    setStatus("preference-status", "Enter a preference up to 180 characters.", true);
  }
});

const SpeechRecognition = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
let activeRecognition = null;

function stopListening() {
  $("microphone").setAttribute("aria-pressed", "false");
  $("microphone").querySelector("span").textContent = "Use mic";
  $("pantry-input").readOnly = false;
  activeRecognition = null;
}

$("microphone").addEventListener("click", () => {
  if (!SpeechRecognition) {
    setStatus("pantry-status", "This browser’s mic entry is unavailable. Type, paste, or use Mac Dictation in the field.", true);
    $("pantry-input").focus();
    return;
  }
  if (activeRecognition) {
    activeRecognition.stop();
    return;
  }
  const recognizer = new SpeechRecognition();
  const startingText = $("pantry-input").value.trimEnd();
  let captured = false;
  let failed = false;
  recognizer.lang = "en-US";
  recognizer.interimResults = true;
  recognizer.continuous = true;
  recognizer.onresult = (event) => {
    const results = Array.from(event.results);
    const spoken = cleanTranscript(results.map((result) => result[0].transcript.trim()).join(", "));
    const separator = /[,;]$/u.test(startingText) ? " " : "\n";
    $("pantry-input").value = [startingText, spoken].filter(Boolean).join(separator).slice(0, 2000);
    captured = Boolean(spoken);
  };
  recognizer.onerror = ({ error }) => {
    failed = true;
    const denied = error === "not-allowed" || error === "service-not-allowed";
    stopListening();
    setStatus("pantry-status", denied
      ? "Microphone access is unavailable. Allow it in your browser, use Mac Dictation, or type your list."
      : "Voice entry ended. You can try again or edit the text already captured.", true);
  };
  recognizer.onend = () => {
    if (activeRecognition === recognizer) stopListening();
    if (failed) return;
    setStatus("pantry-status", captured
      ? "Check the transcript, then choose Add to pantry."
      : "No speech captured. Try again or type your list.");
    if (captured) $("pantry-input").focus();
  };
  try {
    recognizer.start();
    activeRecognition = recognizer;
    $("pantry-input").readOnly = true;
    $("microphone").setAttribute("aria-pressed", "true");
    $("microphone").querySelector("span").textContent = "Stop mic";
    setStatus("pantry-status", "Listening. Say the ingredients, with “comma” between each one. Your browser may process audio online.");
  } catch {
    stopListening();
    setStatus("pantry-status", "Couldn’t start the mic. You can type, paste, or use Mac Dictation.", true);
  }
});

function renderStale() {
  $("stale-status").hidden = !recipes.length || ideasVersion === kitchenSignature();
}

function foodList(tag, entries) {
  const list = element(tag);
  list.append(...entries.map((entry) => element("li", entry)));
  return list;
}

function recipeCard(recipe) {
  const card = element("details", "", "recipe");
  const summary = element("summary");
  const duration = recipe.prepMinutes + recipe.cookMinutes;
  const meta = element("p");
  const time = element("time", `${duration} min total`);
  time.dateTime = `PT${duration}M`;
  meta.append(time, ` · ${recipe.prepMinutes} min prep · ${recipe.cookMinutes} min cook · Serves ${recipe.servings}`);
  summary.append(element("h3", recipe.title), element("p", recipe.description), meta);
  const body = element("div", "", "recipe-body");
  body.append(
    element("p", recipe.appliances.length ? recipe.appliances.join(" · ") : "No appliance needed", "recipe-note"),
    element("h4", "Ingredients"),
    foodList("ul", recipe.ingredients.map((ingredient) => `${ingredient.amount} ${ingredient.name}`)),
    element("h4", "Method"),
    foodList("ol", recipe.steps),
  );
  card.append(summary, body);
  return card;
}

function renderRecipes() {
  $("recipe-list").replaceChildren(...recipes.map(recipeCard));
  $("ideas-empty").hidden = Boolean(recipes.length);
  $("new-ideas").hidden = !recent.length;
  if (recipes.length) {
    renderStale();
    return;
  }
  const completed = ideasVersion === kitchenSignature();
  $("ideas-empty-title").textContent = completed ? "No matching ideas" : (kitchen.ingredients.length ? "Ready when you are" : "Start with your pantry");
  $("ideas-empty-description").textContent = completed
    ? "Try a follow-up or update what’s available in your kitchen."
    : kitchen.ingredients.length
      ? "Get up to five recipes using the ingredients and appliances you’ve selected."
      : "Add the ingredients you have, then get meal ideas with cook times and step-by-step recipes.";
  renderStale();
}

function renderConversation() {
  const log = $("conversation");
  const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 20;
  log.hidden = !messages.length;
  const shown = log.children.length;
  for (const message of messages.slice(shown)) {
    const node = element("p", "", message.role === "user" ? "message message-you" : "message");
    node.append(element("strong", message.role === "user" ? "You" : "Meal Prep"), message.text);
    log.append(node);
  }
  if (atBottom) log.scrollTop = log.scrollHeight;
}

function showWork(message, error = false) {
  $("work-status").hidden = !message;
  setStatus("idea-status", message, error);
}

function setBusy(busy) {
  for (const id of ["generate", "new-ideas", "send-follow-up", "follow-up-input", "remember-follow-up"]) {
    $(id).disabled = busy;
  }
  $("idea-content").setAttribute("aria-busy", String(busy));
  $("cancel-generation").hidden = !busy;
  if (!busy) $("model-progress").hidden = true;
}

function renderModelBadge() {
  $("model-badge").hidden = availability === "unavailable";
  $("model-label").textContent = availability === "available" ? "On-device AI ready" : "On-device AI";
}

function focusIdeas() {
  $("ideas-heading").focus({ preventScroll: true });
  $("ideas").scrollIntoView({ block: "start" });
}

function currentRequest(action, question) {
  return buildRequest(kitchen, { action, question, recipes, recent, messages });
}

function prepareFallback(action, question = "") {
  pendingFallback = { action, question };
  $("fallback-prompt").value = `${systemPrompt}\n\n${currentRequest(action, question)}`;
  $("fallback").hidden = false;
}

function showResponse(result, action, question) {
  if (action === "ask") messages.push({ role: "user", text: question });
  if (result.updateIdeas) {
    recipes = result.recipes;
    recent = uniqueNames([...recent, ...recipes.map((recipe) => recipe.title)]).slice(-15);
    ideasVersion = kitchenSignature();
    renderRecipes();
  }
  if (action === "ask" || result.reply) {
    const reply = result.reply || (recipes.length
      ? `Updated the meal ideas above with ${plural(recipes.length, "recipe")}.`
      : "There aren’t any new matches for this request.");
    messages.push({ role: "assistant", text: reply });
    renderConversation();
  }
  if (result.omitted) {
    showWork("Some ideas were left out because they repeated a meal, used unavailable items, or were incomplete.");
  } else if (result.updateIdeas) {
    showWork(recipes.length
      ? `${plural(recipes.length, "idea")} using your kitchen.`
      : (result.reply || "There aren’t enough suitable ingredients for a new idea."));
  } else {
    showWork("");
  }
}

async function refreshAvailability() {
  if (!globalThis.LanguageModel?.availability) {
    prepareFallback("generate");
    return;
  }
  try {
    availability = await globalThis.LanguageModel.availability(modelOptions);
  } catch {
    availability = "unavailable";
  }
  renderModelBadge();
  if (availability === "unavailable") prepareFallback("generate");
}

async function askKitchen(action, question = "") {
  if (activeGeneration) return false;
  if (action === "generate") focusIdeas();
  if (!kitchen.ingredients.length) {
    showWork("Add at least one ingredient to your pantry first.", true);
    $("pantry-input").focus();
    return false;
  }
  if (!globalThis.LanguageModel?.create || availability === "unavailable") {
    prepareFallback(action, question);
    $("fallback").open = true;
    showWork("On-device AI is unavailable in this browser. Try desktop Chrome or use the ChatGPT option below.", true);
    return false;
  }

  const signature = kitchenSignature();
  const request = currentRequest(action, question);
  const controller = new AbortController();
  activeGeneration = controller;
  setBusy(true);
  showWork(availability === "available" ? "Getting meal ideas…" : "Preparing Chrome’s on-device model…");
  let session;
  let success = false;
  try {
    session = await globalThis.LanguageModel.create({
      ...modelOptions,
      signal: controller.signal,
      monitor(monitor) {
        monitor.addEventListener("downloadprogress", ({ loaded }) => {
          if (controller.signal.aborted) return;
          const percent = Math.floor(loaded * 100);
          $("model-progress").hidden = false;
          $("model-progress").value = percent;
          showWork(percent === 100 ? "Preparing the model…" : `Downloading the on-device model · ${percent}%`);
        });
      },
    });
    availability = "available";
    renderModelBadge();
    $("model-progress").hidden = true;
    showWork(action === "generate" ? "Finding meals you can make…" : "Thinking about your follow-up…");
    let result;
    for (const instruction of ["", "\nPlease correct the reply format and use only the exact item names above."]) {
      const text = await session.prompt(request + instruction, {
        responseConstraint: responseSchema,
        omitResponseConstraintInput: true,
        signal: controller.signal,
      });
      try {
        result = readResponse(text, kitchen, action, recent);
        break;
      } catch (error) {
        if (instruction) throw error;
        showWork("Checking the recipe ingredients and appliances…");
      }
    }
    if (signature !== kitchenSignature()) {
      showWork("Your kitchen or preferences changed. Run the request again to use the updated list.", true);
      return false;
    }
    showResponse(result, action, question);
    if (pendingFallback) prepareFallback("generate");
    success = true;
  } catch (error) {
    if (controller.signal.aborted) {
      showWork("Request canceled.");
    } else {
      const validationMessage = /^The reply/u.test(error.message ?? "");
      showWork(validationMessage
        ? error.message
        : "Chrome couldn’t finish this request. Try again or use ChatGPT below.", true);
      prepareFallback(action, question);
    }
  } finally {
    session?.destroy();
    activeGeneration = null;
    setBusy(false);
  }
  return success;
}

$("generate").addEventListener("click", () => askKitchen("generate"));
$("new-ideas").addEventListener("click", () => askKitchen("generate"));
$("cancel-generation").addEventListener("click", () => activeGeneration?.abort());
$("follow-up-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const question = cleanName($("follow-up-input").value);
  if (!question) return;
  if ($("remember-follow-up").checked) {
    if (!rememberPreference(question)) {
      showWork("Shorten the saved preference to 180 characters or clear the checkbox to ask this once.", true);
      return;
    }
    $("remember-follow-up").checked = false;
  }
  if (await askKitchen("ask", question)) $("follow-up-input").value = "";
  $("follow-up-input").focus();
});

$("copy-prompt").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("fallback-prompt").value);
    setStatus("import-status", "Request copied.");
  } catch {
    $("fallback-prompt").select();
    setStatus("import-status", "The request is selected. Copy it with Command+C or Ctrl+C.");
  }
});

$("import-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (activeGeneration || !pendingFallback) return;
  if (!kitchen.ingredients.length) {
    setStatus("import-status", "Add at least one ingredient to your pantry first.", true);
    return;
  }
  const { action, question } = pendingFallback;
  try {
    const result = readResponse($("import-input").value, kitchen, action, recent);
    showResponse(result, action, question);
    $("import-input").value = "";
    setStatus("import-status", "Reply imported.");
    if (action === "ask" && cleanName($("follow-up-input").value) === question) $("follow-up-input").value = "";
    prepareFallback("generate");
    focusIdeas();
  } catch (error) {
    setStatus("import-status", error.message, true);
  }
});

renderKitchen();
refreshAvailability();
