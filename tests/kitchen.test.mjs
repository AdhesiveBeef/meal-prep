import { deepEqual, match, throws } from "node:assert/strict";
import { test } from "node:test";
import { buildRequest, cleanTranscript, parseIngredients, readKitchen, readResponse } from "../docs/kitchen.mjs";

const kitchen = { ingredients: ["Eggs", "Chives"], preferences: ["Quick meals"] };
const recipe = {
  title: "Chive Scrambled Eggs",
  description: "Soft eggs and finely chopped chives.",
  servings: 1,
  prepMinutes: 2,
  cookMinutes: 5,
  ingredients: [{ name: "eggs", amount: "2" }, { name: "chives", amount: "1 tbsp" }],
  steps: ["Beat the eggs with chopped chives.", "Cook in a nonstick pan over low heat, stirring until set."],
};
const batch = (...recipes) => JSON.stringify({ reply: "", updateIdeas: true, recipes });

test("voice transcript is editable text and uses the same batch parser as typing", () => {
  deepEqual(parseIngredients(cleanTranscript("Eggs comma rice and chicken thighs.")), ["Eggs", "rice", "chicken thighs"]);
  deepEqual(parseIngredients(cleanTranscript("mac and cheese")), ["mac and cheese"]);
  deepEqual(parseIngredients("  eggs; RICE\nEggs, chicken  thighs "), ["eggs", "RICE", "chicken thighs"]);
  deepEqual(readKitchen({ ingredients: ["Eggs", "eggs", null], preferences: ["Quick meals"], retiredField: ["old data"] }), {
    ingredients: ["Eggs"], preferences: ["Quick meals"],
  });
});

test("follow-ups carry the current preferences, recipe order, and recent conversation", () => {
  const request = buildRequest(kitchen, {
    action: "ask",
    question: "Can I air-fry the first one?",
    recipes: [recipe],
    recent: [recipe.title],
    messages: [{ role: "user", text: "I want dinner" }],
  });
  match(request, /"preferences":\["Quick meals"\]/u);
  match(request, /"displayedRecipes":\[\{"title":"Chive Scrambled Eggs"/u);
  match(request, /I want dinner/u);
  match(request, /Can I air-fry the first one\?/u);
});

test("accepts fenced replies and resolves ingredient names to the saved spelling", () => {
  const fenced = ["```json", batch(recipe), "```"].join("\n");
  const response = readResponse(fenced, kitchen, "generate");
  deepEqual(response.recipes[0].ingredients[0], { name: "Eggs", amount: "2" });
  deepEqual(response.omitted, 0);
});

test("rejects unlisted staples and repeated titles", () => {
  const addedSalt = { ...recipe, ingredients: [...recipe.ingredients, { name: "salt", amount: "1 pinch" }] };
  throws(() => readResponse(batch(addedSalt), kitchen, "generate"), /unavailable ingredients/u);
  throws(() => readResponse(batch(recipe), kitchen, "generate", [recipe.title]), /repeated ideas/u);
  const response = readResponse(batch(addedSalt, recipe), kitchen, "generate");
  deepEqual(response.recipes.length, 1);
  deepEqual(response.omitted, 1);
});

test("discards chat text accompanying recipe cards but preserves standalone answers", () => {
  const repeatedRecipe = JSON.stringify({ reply: recipe.title, updateIdeas: true, recipes: [recipe] });
  const questionOnly = JSON.stringify({ reply: "Chives work here.", updateIdeas: false, recipes: [] });
  deepEqual(readResponse(repeatedRecipe, kitchen, "ask").reply, "");
  deepEqual(readResponse(questionOnly, kitchen, "ask").reply, "Chives work here.");
});

test("accepts a sparse pantry response and a question-only follow-up", () => {
  for (const updateIdeas of [true, false]) {
    const result = readResponse(JSON.stringify({ reply: "Any other options in your pantry?", updateIdeas, recipes: [] }), kitchen, "ask");
    deepEqual(result.updateIdeas, updateIdeas);
    deepEqual(result.recipes, []);
  }
  throws(() => readResponse("{", kitchen, "generate"), /valid JSON/u);
  throws(() => readResponse(JSON.stringify({ reply: "Try later.", updateIdeas: false, recipes: [] }), kitchen, "generate"), /meal format/u);
});
