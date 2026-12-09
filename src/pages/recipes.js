const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));

function recipeCard(recipe, owned = false) {
  return `
    <article class="recipe-card" data-category="${escapeHtml(recipe.category || "other").toLowerCase()}">
      <a class="recipe-card__photo" href="#recipe/${encodeURIComponent(recipe.id)}" aria-label="View ${escapeHtml(recipe.name)}">
        <img src="${escapeHtml(recipe.image || "./assets/recipe-pizza.png")}" alt="${escapeHtml(recipe.name)}" loading="lazy">
        ${owned ? '<span class="recipe-card__tag">YOUR RECIPE</span>' : ""}
      </a>
      <div class="recipe-card__body">
        <a class="recipe-card__title" href="#recipe/${encodeURIComponent(recipe.id)}">${escapeHtml(recipe.name)}</a>
        <p>${escapeHtml(recipe.description)}</p>
        <div class="recipe-card__meta"><span>◷ &nbsp;${escapeHtml(recipe.totalTime || "Time varies")}</span><span>♧ &nbsp;${escapeHtml(recipe.servings || "Serves 2")}</span></div>
        <a class="script-button recipe-card__view" href="#recipe/${encodeURIComponent(recipe.id)}">View Recipe</a>
      </div>
    </article>`;
}

export function browseRecipes(recipes) {
  return `
    <section class="recipes-page recipes-page--browse">
      <div class="recipes-heading"><div><p class="eyebrow">THE JUNGLE COOK / RECIPE BOX</p><h1>Recipes: Try some today!</h1></div><label class="recipe-search"><span class="sr-only">Search recipes</span><input id="recipeSearch" type="search" placeholder="Search recipes…" autocomplete="off"><span aria-hidden="true">⌕</span></label></div>
      <div class="category-row" aria-label="Filter recipes by category"><button class="category-chip is-active" data-category="all">All recipes</button><button class="category-chip" data-category="dinner">Dinner</button><button class="category-chip" data-category="lunch">Lunch</button></div>
      <div class="recipe-grid" id="recipeGrid">${recipes.map((recipe) => recipeCard(recipe)).join("")}</div>
      <p class="empty-state" id="browseEmpty" hidden>No recipes match that search. Try another name.</p>
      <div class="browse-note"><span>FROM OUR LOCAL RECIPE BOOK</span><span>New to the kitchen? Start with a favorite.</span></div>
    </section>`;
}

export function myRecipes(recipes, user) {
  const firstName = user?.displayName?.split(" ")[0] || user?.email?.split("@")[0] || "Cook";
  return `
    <section class="recipes-page recipes-page--mine">
      <div class="recipes-heading recipes-heading--mine"><div><p class="eyebrow">YOUR PERSONAL RECIPE BOOK</p><h1>Hey ${escapeHtml(firstName)}, here are your recipes!</h1><p class="page-intro">Recipes you create are saved to your account.</p></div><a class="script-button add-recipe-link" href="#create">+ &nbsp; Create Recipe</a></div>
      ${recipes.length ? `<div class="recipe-grid" id="recipeGrid">${recipes.map((recipe) => recipeCard(recipe, true)).join("")}</div>` : `<div class="empty-recipes"><span class="empty-recipes__icon">✳</span><h2>Your recipe book is waiting</h2><p>Save a favorite recipe of your own and it will be right here.</p><a href="#create" class="script-button">Create your first recipe</a></div>`}
    </section>`;
}

export function recipeDetails(recipe, canEdit = false) {
  if (!recipe) return `<section class="recipes-page"><div class="notice-card"><h1>Recipe not found</h1><p>This recipe may have been removed or is not available to your account.</p><a href="#browse" class="script-button">Back to recipes</a></div></section>`;
  const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
  const instructions = Array.isArray(recipe.instructions) ? recipe.instructions : [];
  return `
    <section class="recipes-page recipe-detail">
      <a href="${canEdit ? "#your-recipes" : "#browse"}" class="back-link">← &nbsp; Back to recipes</a>
      <div class="recipe-detail__hero"><div class="recipe-detail__image"><img src="${escapeHtml(recipe.image || "./assets/recipe-pizza.png")}" alt="${escapeHtml(recipe.name)}"></div><div class="recipe-detail__summary"><p class="eyebrow">${escapeHtml(recipe.category || "RECIPE")}</p><h1>${escapeHtml(recipe.name)}</h1><p class="recipe-detail__description">${escapeHtml(recipe.description)}</p><div class="recipe-detail__stats"><div><span>◷</span><small>TOTAL TIME</small><strong>${escapeHtml(recipe.totalTime || "Not listed")}</strong></div><div><span>♧</span><small>SERVINGS</small><strong>${escapeHtml(recipe.servings || "Not listed")}</strong></div></div>${canEdit ? `<div class="recipe-detail__actions"><a class="script-button" href="#edit/${encodeURIComponent(recipe.id)}">Edit Recipe</a><button class="script-button script-button--coral" type="button" data-delete-recipe="${escapeHtml(recipe.id)}">Delete</button></div>` : ""}</div></div>
      <div class="recipe-detail__columns"><section><h2>Ingredients</h2><ul class="ingredient-list">${ingredients.map((item) => `<li>${escapeHtml(item)}</li>`).join("") || "<li>No ingredients were added.</li>"}</ul></section><section><h2>Instructions</h2><ol class="instruction-list">${instructions.map((item) => `<li>${escapeHtml(item)}</li>`).join("") || "<li>No instructions were added.</li>"}</ol></section></div>
    </section>`;
}

const formRows = (name, values, placeholder, label) => `${values.map((value, index) => `<div class="dynamic-row"><label class="sr-only" for="${name}-${index}">${label} ${index + 1}</label><input class="recipe-list-input" id="${name}-${index}" name="${name}" value="${escapeHtml(value)}" placeholder="${placeholder} ${index + 1}" required><button class="remove-row" type="button" aria-label="Remove ${label.toLowerCase()} ${index + 1}">−</button></div>`).join("")}`;

export function recipeForm(recipe) {
  const editing = Boolean(recipe);
  const ingredients = recipe?.ingredients?.length ? recipe.ingredients : [""];
  const instructions = recipe?.instructions?.length ? recipe.instructions : [""];
  return `
    <section class="recipe-form-page">
      <div class="recipe-form-heading"><p class="eyebrow">${editing ? "MAKE IT YOUR OWN" : "ADD TO YOUR RECIPE BOX"}</p><h1>${editing ? "Edit your recipe" : "Create your recipe"}</h1><p>${editing ? "A few changes can make it just right." : "A good recipe is even better when it is shared."}</p></div>
      <form class="recipe-form" id="recipeForm" data-recipe-id="${escapeHtml(recipe?.id || "")}">
        <label class="photo-picker" for="recipeImage"><span class="photo-picker__icon">＋</span><span><strong>${editing ? "Edit recipe image" : "Add recipe image"}</strong><small>Choose a JPG, PNG, or WebP photo (max 5 MB)</small></span><span class="script-button script-button--coral">Attach file</span><input id="recipeImage" name="image" type="file" accept="image/png,image/jpeg,image/webp" hidden></label>
        <div class="image-preview" id="imagePreview" ${recipe?.image ? "" : "hidden"}>${recipe?.image ? `<img src="${escapeHtml(recipe.image)}" alt="Current recipe photo">` : ""}<button type="button" class="image-clear" id="clearImage">Remove photo</button></div>
        <label class="form-label" for="recipeName">Recipe name</label><input class="form-input" id="recipeName" name="name" value="${escapeHtml(recipe?.name || "")}" maxlength="80" placeholder="Supreme Pizza" required>
        <label class="form-label" for="recipeDescription">Recipe description</label><textarea class="form-input form-input--textarea" id="recipeDescription" name="description" maxlength="400" placeholder="Tell us what makes it special…" required>${escapeHtml(recipe?.description || "")}</textarea>
        <div class="form-pair"><div><label class="form-label" for="recipeTime">Total time</label><input class="form-input" id="recipeTime" name="totalTime" value="${escapeHtml(recipe?.totalTime || "")}" placeholder="30 min" required></div><div><label class="form-label" for="recipeServings">Serving size</label><input class="form-input" id="recipeServings" name="servings" value="${escapeHtml(recipe?.servings || "")}" placeholder="4 servings" required></div></div>
        <label class="form-label" for="recipeCategory">Category</label><select class="form-input" id="recipeCategory" name="category"><option ${recipe?.category === "Dinner" ? "selected" : ""}>Dinner</option><option ${recipe?.category === "Lunch" ? "selected" : ""}>Lunch</option><option ${recipe?.category === "Breakfast" ? "selected" : ""}>Breakfast</option><option ${recipe?.category === "Dessert" ? "selected" : ""}>Dessert</option><option ${recipe?.category === "Other" ? "selected" : ""}>Other</option></select>
        <div class="list-editor"><div class="list-editor__heading"><h2>Ingredients</h2><button class="add-row" type="button" data-add-row="ingredient">+ Add ingredient</button></div><div class="list-editor__rows" id="ingredientRows">${formRows("ingredient", ingredients, "Ingredient", "Ingredient")}</div></div>
        <div class="list-editor"><div class="list-editor__heading"><h2>Instructions</h2><button class="add-row" type="button" data-add-row="instruction">+ Add step</button></div><div class="list-editor__rows" id="instructionRows">${formRows("instruction", instructions, "Step", "Instruction")}</div></div>
        <p class="form-help" id="uploadHelp">Your recipe is saved to your account. Photos are stored securely in Firebase Storage.</p>
        <button class="script-button form-submit" type="submit">${editing ? "Submit Changes" : "Create Recipe"}</button>
      </form>
    </section>`;
}
