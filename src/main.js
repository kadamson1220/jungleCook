import "./scss/styles.scss";
import { auth, db, firebaseReady, storage } from "./firebase.js";
import { getRoute, loadPage } from "./model.js";
import localRecipes from "./data/recipes.json";
import {
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import {
  deleteObject,
  getDownloadURL,
  ref,
  uploadBytes,
} from "firebase/storage";

const app = document.querySelector("#app");
const menuButton = document.querySelector("#menuButton");
const mainNav = document.querySelector("#mainNav");
const toast = document.querySelector("#toast");
let currentUser = null;
let authResolved = false;
let renderVersion = 0;
let toastTimer;
let selectedImage = null;
let imagePreviewUrl = null;
let removeCurrentImage = false;

function showToast(message, duration = 3400) {
  toast.textContent = message;
  toast.classList.add("toast--visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(
    () => toast.classList.remove("toast--visible"),
    duration
  );
}

function showPopup(title, message) {
  window.alert(`${title}\n\n${message}`);
}

function closeMenu() {
  mainNav.classList.remove("site-nav--open");
  menuButton.setAttribute("aria-expanded", "false");
  menuButton.setAttribute("aria-label", "Open menu");
}

function updateNavigation() {
  const route = getRoute();
  const links = [
    ["Home", "#home", "home"],
    ["Browse", "#browse", "browse"],
    ["Create Recipe", "#create", "create"],
  ];
  if (currentUser)
    links.push(["Your Recipes", "#your-recipes", "your-recipes"]);
  links.push(
    currentUser ? ["Logout", "#logout", "logout"] : ["Login", "#login", "login"]
  );
  mainNav.innerHTML = links
    .map(
      ([label, href, id]) =>
        `<a href="${href}" class="${
          id === "login" || id === "logout" ? "site-nav__login" : ""
        } ${route.page === id ? "is-current" : ""}" ${
          id === "logout" ? 'data-logout="true"' : ""
        }>${label}</a>`
    )
    .join("");
}

function errorText(error) {
  const messages = {
    "auth/invalid-credential": "That email and password do not exist.",
    "auth/user-not-found": "No account was found for that email.",
    "auth/wrong-password": "That email and password do not exist.",
    "auth/email-already-in-use": "An account already uses that email.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Choose a password with at least 6 characters.",
    "auth/operation-not-allowed":
      "Email and password sign-in is not enabled in Firebase Authentication.",
    "auth/too-many-requests":
      "There have been too many attempts. Wait a little and try again.",
    "auth/network-request-failed":
      "Check your internet connection and try again.",
    "permission-denied":
      "Firebase blocked this request. Check that the current Firestore rules have been published.",
    "storage/unauthorized":
      "Firebase Storage blocked this photo. Check that the Storage rules have been published.",
    "storage/bucket-not-found":
      "Set up the Storage bucket in your Firebase project, then try again.",
  };
  return (
    messages[error?.code] ||
    error?.message ||
    "Something went wrong. Please try again."
  );
}

function loadingMarkup(message) {
  return `<section class="load-state"><span class="load-state__spinner"></span><p>${message}</p></section>`;
}

function pageMarkup(route, context = {}) {
  const page = loadPage(route, context);
  if (page.includes("site-footer")) return page;
  return `${page}<footer class="site-footer site-footer--route"><span>Copyright © 2019 The Jungle Cook</span><nav class="site-footer__links" aria-label="Footer navigation"><a href="#login">Login</a><a href="#browse">Recipes</a><a href="#create">Create Recipe</a><a href="#your-recipes">Your Recipes</a></nav><div class="site-footer__social"><img src="./assets/facebook.png" alt=""><img src="./assets/instagram.png" alt=""></div></footer>`;
}

async function getMyRecipeList() {
  const recipeQuery = query(
    collection(db, "recipes"),
    where("ownerId", "==", currentUser.uid)
  );
  const snapshot = await getDocs(recipeQuery);
  return snapshot.docs
    .map((item) => ({ id: item.id, ...item.data() }))
    .sort((a, b) => {
      const first = a.updatedAt?.toMillis?.() || a.createdAt?.toMillis?.() || 0;
      const second =
        b.updatedAt?.toMillis?.() || b.createdAt?.toMillis?.() || 0;
      return second - first;
    });
}

async function getOwnedRecipe(id) {
  const snapshot = await getDoc(doc(db, "recipes", id));
  if (!snapshot.exists() || snapshot.data().ownerId !== currentUser?.uid)
    return null;
  return { id: snapshot.id, ...snapshot.data() };
}

async function render() {
  const token = ++renderVersion;
  const route = getRoute();
  document.body.dataset.page = route.page;
  window.scrollTo(0, 0);
  updateNavigation();
  closeMenu();
  selectedImage = null;
  removeCurrentImage = false;
  if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
  imagePreviewUrl = null;

  if (["create", "your-recipes", "edit"].includes(route.page) && !currentUser) {
    if (firebaseReady && !authResolved) {
      app.innerHTML = loadingMarkup("Checking your account…");
      return;
    }
    showToast("Log in first to create and manage your recipes.");
    window.location.hash = "login";
    return;
  }
  if (route.page === "logout") {
    if (firebaseReady) await signOut(auth);
    window.location.hash = "home";
    showToast("You are logged out.");
    return;
  }
  if (route.page === "browse") {
    app.innerHTML = loadingMarkup("Opening the recipe book…");
    app.innerHTML = pageMarkup(route, { recipes: localRecipes });
    return;
  }
  if (route.page === "your-recipes") {
    app.innerHTML = loadingMarkup("Loading your recipes from Firebase…");
    try {
      const recipes = await getMyRecipeList();
      if (token !== renderVersion) return;
      app.innerHTML = pageMarkup(route, { recipes, user: currentUser });
    } catch (error) {
      if (token !== renderVersion) return;
      app.innerHTML = pageMarkup(route, { recipes: [], user: currentUser });
      showPopup("Could not load your recipes", errorText(error));
    }
    return;
  }
  if (["recipe", "edit"].includes(route.page)) {
    const localRecipe = localRecipes.find((item) => item.id === route.id);
    if (localRecipe && route.page === "recipe") {
      app.innerHTML = loadPage(route, { recipe: localRecipe, canEdit: false });
      return;
    }
    if (!firebaseReady) {
      app.innerHTML = pageMarkup(route, { recipe: null });
      showPopup(
        "Firebase needs setup",
        "Add your Firebase settings to .env to open recipes saved to your account."
      );
      return;
    }
    if (!currentUser) {
      showToast("Log in to open this recipe.");
      window.location.hash = "login";
      return;
    }
    app.innerHTML = loadingMarkup("Loading recipe details…");
    try {
      const recipe = await getOwnedRecipe(route.id);
      if (token !== renderVersion) return;
      app.innerHTML =
        route.page === "edit"
          ? recipe
            ? pageMarkup(route, { recipe })
            : pageMarkup({ page: "recipe" }, { recipe: null })
          : pageMarkup(route, { recipe, canEdit: Boolean(recipe) });
      if (!recipe)
        showPopup(
          "Recipe unavailable",
          "That recipe is not available in your account."
        );
    } catch (error) {
      if (token !== renderVersion) return;
      app.innerHTML = pageMarkup({ page: "recipe" }, { recipe: null });
      showPopup("Could not open recipe", errorText(error));
    }
    return;
  }
  app.innerHTML = pageMarkup(route, { user: currentUser });
}

async function handleLogin(event) {
  event.preventDefault();
  const form = event.target;
  const email = form.querySelector('[name="email"]')?.value.trim() || "";
  const password = form.querySelector('[name="password"]')?.value || "";

  if (!email || !password) {
    showPopup("Missing information", "Enter your email address and password.");
    return;
  }

  if (!firebaseReady)
    return showPopup(
      "Firebase needs setup",
      "Add your Firebase settings to .env before signing in."
    );
  try {
    form.querySelector("button[type=submit]").disabled = true;
    showToast("Signing in…", 9000);
    await signInWithEmailAndPassword(auth, email, password);
    showPopup("Login successful", "Welcome back!");
    window.location.hash = "home";
  } catch (error) {
    showPopup("Login failed", errorText(error));
  } finally {
    const button = form.querySelector("button[type=submit]");
    if (button) button.disabled = false;
  }
}

async function handleSignup(event) {
  event.preventDefault();
  const form = event.target;
  const firstName =
    form.querySelector('[name="firstName"]')?.value.trim() || "";
  const lastName = form.querySelector('[name="lastName"]')?.value.trim() || "";
  const email = form.querySelector('[name="email"]')?.value.trim() || "";
  const password = form.querySelector('[name="password"]')?.value || "";

  if (!firstName || !lastName || !email || !password) {
    showPopup(
      "Missing information",
      "Fill in your first name, last name, email, and password."
    );
    return;
  }

  if (!firebaseReady)
    return showPopup(
      "Firebase needs setup",
      "Add your Firebase settings to .env before creating an account."
    );
  let accountCreated = false;
  try {
    form.querySelector("button[type=submit]").disabled = true;
    showToast("Creating your account…", 9000);
    const result = await createUserWithEmailAndPassword(auth, email, password);
    accountCreated = true;
    try {
      await updateProfile(result.user, {
        displayName: `${firstName} ${lastName}`.trim(),
      });
    } catch (profileError) {
      console.error(
        "Account was created, but the display name could not be saved.",
        profileError
      );
    }
    showPopup(
      "Account created",
      "Your account is ready. Welcome to the kitchen!"
    );
    window.location.hash = "home";
  } catch (error) {
    console.error("Jungle Cook sign-up error:", error.code, error.message);
    const details = accountCreated
      ? "Your account was created, but the profile name could not be updated. You can still log in and use the app."
      : `${errorText(error)}\n\nFirebase error code: ${
          error.code || "unknown"
        }`;
    showPopup(
      accountCreated ? "Account created" : "Account not created",
      details
    );
  } finally {
    const button = form.querySelector("button[type=submit]");
    if (button) button.disabled = false;
  }
}

function addRecipeRow(type) {
  const container = document.querySelector(
    type === "ingredient" ? "#ingredientRows" : "#instructionRows"
  );
  const name = type === "ingredient" ? "ingredient" : "instruction";
  const label = type === "ingredient" ? "Ingredient" : "Instruction";
  const number = container.querySelectorAll(".dynamic-row").length + 1;
  const rowId = `${name}-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 6)}`;
  const row = document.createElement("div");
  row.className = "dynamic-row";
  row.innerHTML = `<label class="sr-only" for="${rowId}">${label} ${number}</label><input class="recipe-list-input" id="${rowId}" name="${name}" placeholder="${label} ${number}" required><button class="remove-row" type="button" aria-label="Remove ${label.toLowerCase()} ${number}">−</button>`;
  container.append(row);
  row.querySelector("input").focus();
}

function collectRows(form, fieldName) {
  return [...form.querySelectorAll(`[name="${fieldName}"]`)]
    .map((input) => input.value.trim())
    .filter(Boolean);
}

async function saveRecipe(event) {
  event.preventDefault();
  const form = event.target;
  if (!currentUser) {
    showPopup("Login required", "Log in first to save your recipe.");
    window.location.hash = "login";
    return;
  }
  if (!firebaseReady)
    return showPopup(
      "Firebase needs setup",
      "Add your Firebase settings to .env before saving a recipe."
    );

  const formData = new FormData(form);
  const file = selectedImage || formData.get("image");
  const button = form.querySelector(".form-submit");
  button.disabled = true;
  button.textContent = file?.size
    ? "Uploading your recipe…"
    : "Saving your recipe…";
  showToast(
    file?.size
      ? "Uploading recipe photo and saving…"
      : "Saving your recipe to Firebase…",
    15000
  );
  try {
    const existingRecipe = form.dataset.recipeId
      ? await getOwnedRecipe(form.dataset.recipeId)
      : null;
    if (form.dataset.recipeId && !existingRecipe)
      throw new Error("You can only edit a recipe in your account.");
    let image = removeCurrentImage ? "" : existingRecipe?.image || "";
    if (file && file.size) {
      if (!storage) throw new Error("Firebase Storage is not configured yet.");
      if (file.size > 5 * 1024 * 1024)
        throw new Error("Choose an image smaller than 5 MB.");
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
      const imageRef = ref(
        storage,
        `recipes/${currentUser.uid}/${Date.now()}-${safeName}`
      );
      await uploadBytes(imageRef, file, { contentType: file.type });
      image = await getDownloadURL(imageRef);
    }
    const fields = {
      name: String(formData.get("name")).trim(),
      description: String(formData.get("description")).trim(),
      totalTime: String(formData.get("totalTime")).trim(),
      servings: String(formData.get("servings")).trim(),
      category: String(formData.get("category")),
      ingredients: collectRows(form, "ingredient"),
      instructions: collectRows(form, "instruction"),
      image,
      ownerId: currentUser.uid,
      updatedAt: serverTimestamp(),
    };
    if (existingRecipe) {
      await updateDoc(doc(db, "recipes", existingRecipe.id), fields);
      showPopup("Recipe updated", "Your recipe changes are saved.");
      window.location.hash = `recipe/${encodeURIComponent(existingRecipe.id)}`;
    } else {
      const saved = await addDoc(collection(db, "recipes"), {
        ...fields,
        createdAt: serverTimestamp(),
      });
      showPopup("Recipe created", "Your recipe is in your recipe book!");
      window.location.hash = `recipe/${encodeURIComponent(saved.id)}`;
    }
  } catch (error) {
    showPopup("Recipe not saved", errorText(error));
    button.disabled = false;
    button.textContent = form.dataset.recipeId
      ? "Submit Changes"
      : "Create Recipe";
  }
}

async function removeRecipe(id) {
  if (!currentUser || !confirm("Delete this recipe from your recipe book?"))
    return;
  try {
    const recipe = await getOwnedRecipe(id);
    if (!recipe)
      return showPopup(
        "Recipe unavailable",
        "That recipe is not available in your account."
      );
    await deleteDoc(doc(db, "recipes", id));
    if (recipe.image && storage) {
      try {
        await deleteObject(ref(storage, recipe.image));
      } catch {
        /* A missing photo should not block deleting its recipe. */
      }
    }
    showPopup(
      "Recipe deleted",
      "The recipe was removed from your recipe book."
    );
    window.location.hash = "your-recipes";
  } catch (error) {
    showPopup("Recipe not deleted", errorText(error));
  }
}

function applyBrowseFilters() {
  const search = document.querySelector("#recipeSearch");
  const grid = document.querySelector("#recipeGrid");
  if (!search || !grid) return;
  const queryText = search.value.trim().toLowerCase();
  const activeCategory =
    document.querySelector(".category-chip.is-active")?.dataset.category ||
    "all";
  const cards = [...grid.querySelectorAll(".recipe-card")];
  let visible = 0;
  cards.forEach((card) => {
    const matchesSearch = card.textContent.toLowerCase().includes(queryText);
    const matchesCategory =
      activeCategory === "all" || card.dataset.category === activeCategory;
    card.hidden = !(matchesSearch && matchesCategory);
    if (!card.hidden) visible += 1;
  });
  const empty = document.querySelector("#browseEmpty");
  if (empty) empty.hidden = visible > 0;
}

app.addEventListener("submit", (event) => {
  if (event.target.id === "loginForm") handleLogin(event);
  if (event.target.id === "signupForm") handleSignup(event);
  if (event.target.id === "recipeForm") saveRecipe(event);
});

app.addEventListener("click", (event) => {
  const logoutLink = event.target.closest("[data-logout]");
  if (logoutLink) {
    event.preventDefault();
    signOut(auth)
      .then(() => {
        window.location.hash = "home";
        showPopup("Logged out", "You are now signed out.");
      })
      .catch((error) => showPopup("Logout failed", errorText(error)));
    return;
  }
  const addButton = event.target.closest("[data-add-row]");
  if (addButton) {
    addRecipeRow(addButton.dataset.addRow);
    return;
  }
  const removeButton = event.target.closest(".remove-row");
  if (removeButton) {
    const rows = removeButton.closest(".list-editor__rows");
    if (rows.querySelectorAll(".dynamic-row").length > 1)
      removeButton.closest(".dynamic-row").remove();
    else showToast("Keep at least one row in this list.");
    return;
  }
  const category = event.target.closest(".category-chip");
  if (category) {
    document
      .querySelectorAll(".category-chip")
      .forEach((chip) => chip.classList.toggle("is-active", chip === category));
    applyBrowseFilters();
    return;
  }
  const deleteButton = event.target.closest("[data-delete-recipe]");
  if (deleteButton) removeRecipe(deleteButton.dataset.deleteRecipe);
});

app.addEventListener("input", (event) => {
  if (event.target.id === "recipeSearch") applyBrowseFilters();
});
app.addEventListener("change", (event) => {
  if (event.target.id !== "recipeImage") return;
  selectedImage = event.target.files?.[0] || null;
  if (selectedImage) removeCurrentImage = false;
  const preview = document.querySelector("#imagePreview");
  if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
  imagePreviewUrl = selectedImage ? URL.createObjectURL(selectedImage) : null;
  if (preview && imagePreviewUrl) {
    preview.innerHTML = `<img src="${imagePreviewUrl}" alt="Selected recipe photo"><button type="button" class="image-clear" id="clearImage">Remove photo</button>`;
    preview.hidden = false;
  }
});
app.addEventListener("click", (event) => {
  if (!event.target.closest("#clearImage")) return;
  selectedImage = null;
  const input = document.querySelector("#recipeImage");
  if (input) input.value = "";
  const preview = document.querySelector("#imagePreview");
  if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
  imagePreviewUrl = null;
  removeCurrentImage = Boolean(
    document.querySelector("#recipeForm")?.dataset.recipeId
  );
  if (preview) {
    preview.innerHTML = "";
    preview.hidden = true;
  }
});

menuButton.addEventListener("click", () => {
  const isOpen = mainNav.classList.toggle("site-nav--open");
  menuButton.setAttribute("aria-expanded", String(isOpen));
  menuButton.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
});
mainNav.addEventListener("click", (event) => {
  if (event.target.closest("a")) closeMenu();
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".site-header")) closeMenu();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenu();
});
window.addEventListener("hashchange", render);

if (firebaseReady) {
  onAuthStateChanged(
    auth,
    (user) => {
      currentUser = user;
      authResolved = true;
      updateNavigation();
      if (["your-recipes", "create", "edit"].includes(getRoute().page))
        render();
    },
    (error) => {
      authResolved = true;
      showPopup("Account check failed", errorText(error));
    }
  );
}
render();
