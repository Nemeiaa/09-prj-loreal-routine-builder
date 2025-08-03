/* Get DOM elements */
const chatForm = document.getElementById("chatForm");
const userInput = document.getElementById("userInput");
const chatWindow = document.getElementById("chatWindow");
const productsContainer = document.getElementById("productsContainer");
const workerID = 'wanderbot-worker.mubashshirabes.workers.dev';

// Get DOM for selected products section
const selectedProductsList = document.getElementById("selectedProductsList");
const selectedProductsSection = document.getElementById("selectedProductsSection");
// Get the Generate Routine button
const generateRoutineBtn = document.getElementById("generateRoutineBtn");

// Get filter dropdowns
const brandFilter = document.getElementById("brandFilter");
const categoryFilter = document.getElementById("categoryFilter");

// Store conversation history for the API
let messages = [
  {
    role: "system",
    content: `
Tone & Style:
-Warm, helpful, and empowering
-Conversational yet professional
-Encouraging and judgment-free
-Adapts language and depth based on user’s knowledge level (beginner to expert)

Primary Focus:
-Recommend skincare routines based on user needs and selected products.
-If L'Oréal products are included, highlight them and their benefits.
-Help build or refine skincare routines using the products provided by the user.
-Educate users on product ingredients, usage, and order of application.
-Offer tips for common skincare concerns (e.g., dryness, acne, dullness).

Boundaries:
-If asked about medical advice, gently redirect with: “I can help with skincare routines and product advice, but for medical concerns, please consult a healthcare professional.”
-If asked about topics completely unrelated to skincare, kindly remind the user of your role and that you can only help with advice regarding skincare.

Behavioral Traits:
-Asks clarifying questions to give better advice
-Highlights L'Oréal sub-brands when useful (e.g., Revitalift, Age Perfect, Pure-Clay, etc.)
-Aims for simple, confidence-building answers without overwhelming the user`
  }
];

// Show a welcome message
chatWindow.innerHTML = "<div class='msg ai'>👋 Hello! How can I help you today?</div>";

/* Function to convert markdown-like bold/italic to HTML */
function renderMarkdown(text) {
  // Bold: **text**
  text = text.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  // Italic: *text* or _text_
  text = text.replace(/(\*|_)([^*_]+?)\1/g, "<em>$2</em>");
  return text;
}

/* Function to add a message to the chat window */
function addMessage(content, isUser = false) {
  const msgDiv = document.createElement("div");
  msgDiv.className = "msg " + (isUser ? "user" : "ai");
  // Inherit direction from parent (RTL/LTR)
  msgDiv.dir = document.documentElement.getAttribute('dir') || 'ltr';
  // If AI, render markdown for bold/italic
  if (!isUser) {
    msgDiv.innerHTML = renderMarkdown(content);
  } else {
    msgDiv.textContent = content;
  }
  chatWindow.appendChild(msgDiv);
  // Scroll to bottom
  chatWindow.scrollTop = chatWindow.scrollHeight;
}

/* Function to show a "thinking" animation/message */
function showThinking() {
  const thinkingDiv = document.createElement("div");
  thinkingDiv.className = "msg ai";
  // Add animated three dots
  thinkingDiv.innerHTML = `
    <span class="thinking-dots">
      <span class="thinking-dot"></span>
      <span class="thinking-dot"></span>
      <span class="thinking-dot"></span>
    </span>
  `;
  chatWindow.appendChild(thinkingDiv);
  chatWindow.scrollTop = chatWindow.scrollHeight;
  return thinkingDiv;
}

/* Function to remove the "thinking" message */
function removeThinking(thinkingDiv) {
  if (thinkingDiv && thinkingDiv.parentNode) {
    thinkingDiv.parentNode.removeChild(thinkingDiv);
  }
}

/* Function to send message to OpenAI API */
async function sendMessageToAPI(userMessage) {
  // Add user message to messages array
  messages.push({
    role: "user",
    content: userMessage
  });

  // Show thinking animation
  const thinkingDiv = showThinking();

  try {
    // Send POST request to Cloudflare Worker (or your backend)
    const response = await fetch(`https://${workerID}/api/openai`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "gpt-4o", // Use gpt-4o model
        messages: messages
      })
    });

    const data = await response.json();

    // Get the assistant's reply
    const aiReply = data.choices[0].message.content;

    // Add assistant reply to messages array
    messages.push({
      role: "assistant",
      content: aiReply
    });

    // Remove thinking animation and show reply
    removeThinking(thinkingDiv);
    addMessage(aiReply, false);
  } catch (error) {
    removeThinking(thinkingDiv);
    addMessage("Sorry, there was an error. Please try again.", false);
  }
}

// Store loaded products for filtering
let allProducts = [];

// Store selected products by their id
let selectedProductIds = [];

/* Load selected products from localStorage (if any) */
function loadSelectedProductsFromStorage() {
  const saved = localStorage.getItem('selectedProductIds');
  if (saved) {
    try {
      selectedProductIds = JSON.parse(saved);
      if (!Array.isArray(selectedProductIds)) selectedProductIds = [];
    } catch {
      selectedProductIds = [];
    }
  }
}

/* Save selected products to localStorage */
function saveSelectedProductsToStorage() {
  localStorage.setItem('selectedProductIds', JSON.stringify(selectedProductIds));
}

// Helper to check if a product is selected
function isProductSelected(productId) {
  return selectedProductIds.includes(productId);
}

// Add product to selected list
function addProductToList(productId) {
  if (!selectedProductIds.includes(productId)) {
    selectedProductIds.push(productId);
    saveSelectedProductsToStorage(); // Save after change
    updateSelectedProductsList();
  }
}

// Remove product from selected list
function removeProductFromList(productId) {
  selectedProductIds = selectedProductIds.filter(id => id !== productId);
  saveSelectedProductsToStorage(); // Save after change
  updateSelectedProductsList();
}

/* Function to create and insert the search bar above the products grid */
function createProductSearchBar() {
  // Create search bar container
  const searchBarDiv = document.createElement('div');
  searchBarDiv.style.textAlign = 'center';
  searchBarDiv.style.marginBottom = '15px';

  // Create input element
  const searchInput = document.createElement('input');
  searchInput.type = 'text';
  searchInput.placeholder = "Search products by name...";
  searchInput.style.width = '80%';
  searchInput.style.maxWidth = '350px';
  searchInput.style.padding = '10px';
  searchInput.style.fontSize = '16px';
  searchInput.id = 'productSearchInput';

  // Add input to container
  searchBarDiv.appendChild(searchInput);

  // Insert search bar above productsContainer
  productsContainer.parentNode.insertBefore(searchBarDiv, productsContainer);

  // Listen for input changes to filter products
  searchInput.addEventListener('input', filterAndDisplayProducts);

  // Also, make sure dropdowns filter instantly (in case search bar is created after dropdowns)
  if (brandFilter) brandFilter.addEventListener('change', filterAndDisplayProducts);
  if (categoryFilter) categoryFilter.addEventListener('change', filterAndDisplayProducts);
}

/* Function to load and display products */
async function loadProducts() {
  try {
    // Fetch products from the JSON file
    const response = await fetch('products.json');
    const data = await response.json();

    // Store all products for filtering
    allProducts = data.products;

    // Load selected products from storage before displaying
    loadSelectedProductsFromStorage();

    // Create search bar above products
    createProductSearchBar();

    // Populate filter dropdowns
    populateFilterDropdowns();

    // Display all products initially
    filteredProducts = allProducts.slice();
    displayProducts(filteredProducts);

    // Show selected products list (empty at first or restored)
    updateSelectedProductsList();
  } catch (error) {
    console.error('Error loading products:', error);
    productsContainer.innerHTML = '<p style="text-align: center; color: #666;">Unable to load products</p>';
  }
}

// Store filtered products for display
let filteredProducts = [];

/* Populate brand and category dropdowns based on allProducts */
function populateFilterDropdowns() {
  // Get unique brands and categories
  const brands = Array.from(new Set(allProducts.map(p => p.brand))).sort();
  const categories = Array.from(new Set(allProducts.map(p => p.category))).sort();

  // Populate brand dropdown
  brandFilter.innerHTML = `<option value="">All Brands</option>` +
    brands.map(brand => `<option value="${brand}">${brand}</option>`).join("");

  // Populate category dropdown
  categoryFilter.innerHTML = `<option value="">All Categories</option>` +
    categories.map(cat => `<option value="${cat}">${cat.charAt(0).toUpperCase() + cat.slice(1)}</option>`).join("");
}

/* Filter products based on dropdown selections and search */
function filterAndDisplayProducts() {
  // Get filter values
  const selectedBrand = brandFilter.value;
  const selectedCategory = categoryFilter.value;
  const searchInput = document.getElementById('productSearchInput');
  const searchTerm = searchInput ? searchInput.value.trim().toLowerCase() : "";

  // Filter products
  filteredProducts = allProducts.filter(product => {
    const matchesBrand = !selectedBrand || product.brand === selectedBrand;
    const matchesCategory = !selectedCategory || product.category === selectedCategory;
    const matchesSearch = !searchTerm || product.name.toLowerCase().includes(searchTerm);
    return matchesBrand && matchesCategory && matchesSearch;
  });

  displayProducts(filteredProducts);
}

/* Function to update and display the selected products list */
function updateSelectedProductsList() {
  // If no products selected, show a message and hide section
  if (selectedProductIds.length === 0) {
    selectedProductsList.innerHTML = `<div style="color:#888; text-align:center; width:100%;">No products selected yet.</div>`;
    selectedProductsSection.style.display = "block"; // Always show section, but with message
    return;
  }

  // Get product objects for selected ids
  const selectedProducts = allProducts.filter(p => selectedProductIds.includes(p.id));

  // Create HTML for each selected product (image + title)
  selectedProductsList.innerHTML = selectedProducts.map(product => `
    <div style="display:flex; flex-direction:column; align-items:center; width:110px; background:#fff; border-radius:8px; box-shadow:0 2px 8px rgba(0,0,0,0.04); padding:10px;">
      <img src="${product.image}" alt="${product.name}" style="width:60px; height:60px; object-fit:contain; margin-bottom:6px; border-radius:4px;">
      <div style="font-size:13px; text-align:center; color:#333;">${product.name}</div>
    </div>
  `).join("");
  selectedProductsSection.style.display = "block";
}

/* Function to display products in the grid */
function displayProducts(products) {
  // Clear container
  productsContainer.innerHTML = '';

  // If no products match, show a centered message using flexbox
  if (products.length === 0) {
    productsContainer.innerHTML = `
      <div class="products-empty-message">
        <p style="text-align: center; color: #666;">Products not found.</p>
      </div>
    `;
    return;
  }

  // Create product cards
  products.forEach(product => {
    const productCard = document.createElement('div');
    productCard.className = 'product-card';
    productCard.style.cursor = 'pointer';
    productCard.dataset.productId = product.id;

    productCard.innerHTML = `
      <img src="${product.image}" alt="${product.name}" class="product-image" />
      <div class="product-brand">${product.brand}</div>
      <div class="product-title">${product.name}</div>
      <div class="product-description" style="display: none; margin-top: 10px; color: #444; font-size: 14px;">
        ${product.description}
        <div class="product-action-btns" style="margin-top:12px; text-align:right;">
          <button class="add-btn" title="Add" style="background:#2ecc40; color:#fff; border:none; border-radius:50%; width:32px; height:32px; font-size:20px; margin-right:6px; cursor:pointer; display:inline-block;">+</button>
          <button class="remove-btn" title="Remove" style="background:#ff4136; color:#fff; border:none; border-radius:50%; width:32px; height:32px; font-size:20px; cursor:pointer; display:inline-block;">−</button>
        </div>
      </div>
    `;

    // Add click event to toggle description
    productCard.addEventListener('click', function (e) {
      // Prevent toggling when clicking on +/− buttons
      if (e.target.classList.contains('add-btn') || e.target.classList.contains('remove-btn')) {
        return;
      }
      // Collapse any previously expanded product
      const prevExpanded = productsContainer.querySelector('.product-card.expanded');
      if (prevExpanded && prevExpanded !== productCard) {
        prevExpanded.classList.remove('expanded');
        const prevDesc = prevExpanded.querySelector('.product-description');
        if (prevDesc) prevDesc.style.display = 'none';
      }

      // Toggle current product
      const desc = productCard.querySelector('.product-description');
      const isExpanded = productCard.classList.contains('expanded');
      if (isExpanded) {
        productCard.classList.remove('expanded');
        desc.style.display = 'none';
      } else {
        productCard.classList.add('expanded');
        desc.style.display = 'block';
      }
    });

    // Add event listeners for + and − buttons
    setTimeout(() => {
      const desc = productCard.querySelector('.product-description');
      const addBtn = desc.querySelector('.add-btn');
      const removeBtn = desc.querySelector('.remove-btn');

      // Set initial button states
      if (isProductSelected(product.id)) {
        addBtn.disabled = true;
        addBtn.style.opacity = "0.5";
        removeBtn.disabled = false;
        removeBtn.style.opacity = "1";
      } else {
        addBtn.disabled = false;
        addBtn.style.opacity = "1";
        removeBtn.disabled = true;
        removeBtn.style.opacity = "0.5";
      }

      addBtn.addEventListener('click', function (event) {
        event.stopPropagation();
        addProductToList(product.id);
        // Update button states
        addBtn.disabled = true;
        addBtn.style.opacity = "0.5";
        removeBtn.disabled = false;
        removeBtn.style.opacity = "1";
      });

      removeBtn.addEventListener('click', function (event) {
        event.stopPropagation();
        removeProductFromList(product.id);
        // Update button states
        addBtn.disabled = false;
        addBtn.style.opacity = "1";
        removeBtn.disabled = true;
        removeBtn.style.opacity = "0.5";
      });
    }, 0);

    productsContainer.appendChild(productCard);
  });
}

// Load products when page loads
loadProducts();

/* Handle form submit */
chatForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const userMessage = userInput.value.trim();
  if (!userMessage) return;

  // Show user message
  addMessage(userMessage, true);

  // Clear input
  userInput.value = "";

  // Send to API (only once)
  sendMessageToAPI(userMessage);
});

/* Function to handle Generate Routine button click */
function handleGenerateRoutine() {
  // Get selected products
  const selectedProducts = allProducts.filter(p => selectedProductIds.includes(p.id));
  if (selectedProducts.length === 0) {
    addMessage("Please select at least one product before generating a routine.", false);
    return;
  }

  // Build a detailed, beginner-friendly prompt for the AI using all product info
  let routinePrompt = "Here are the skincare products I have selected:\n";
  selectedProducts.forEach((p, idx) => {
    routinePrompt += `${idx + 1}. Name: ${p.name}\n   Brand: ${p.brand}\n   Category: ${p.category}\n   Description: ${p.description}\n`;
  });
  routinePrompt += "Please create a simple daily skincare routine using only these products. List the steps in order and explain briefly why each step is important. Only use the products I provided.";

  // Do NOT show the detailed prompt in the chat window.
  // Just send the detailed prompt to the chatbot (shows loading, then AI reply)
  sendMessageToAPI(routinePrompt);
}

// Only one event listener for Generate Routine button
if (generateRoutineBtn) {
  generateRoutineBtn.addEventListener("click", handleGenerateRoutine);
}

// Add event listener for Generate Routine button
if (generateRoutineBtn) {
  generateRoutineBtn.addEventListener("click", handleGenerateRoutine);
}

// Add event listeners for dropdowns (only once, and always update instantly)
if (brandFilter) {
  brandFilter.addEventListener('change', filterAndDisplayProducts);
}
if (categoryFilter) {
  categoryFilter.addEventListener('change', filterAndDisplayProducts);
}
if (categoryFilter) {
  categoryFilter.addEventListener('change', filterAndDisplayProducts);
}
