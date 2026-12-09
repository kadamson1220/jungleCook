import home from "./pages/home.js";
import login from "./pages/login.js";
import { browseRecipes, myRecipes, recipeDetails, recipeForm } from "./pages/recipes.js";

export function getRoute() {
  const [page = "home", id] = window.location.hash.slice(1).split("/");
  return { page, id: id ? decodeURIComponent(id) : null };
}

export function loadPage(route, context = {}) {
  switch (route.page) {
    case "login": return login();
    case "browse": return browseRecipes(context.recipes || []);
    case "your-recipes": return myRecipes(context.recipes || [], context.user);
    case "recipe": return recipeDetails(context.recipe, context.canEdit);
    case "create": return recipeForm(null);
    case "edit": return recipeForm(context.recipe);
    default: return home();
  }
}
