// API Configuration - Auto-detect environment
const API_URL = (() => {
    const protocol = window.location.protocol;
    const hostname = window.location.hostname;
    const port = window.location.port;
    return port ? `${protocol}//${hostname}:${port}/api` : `${protocol}//${hostname}/api`;
})();

// Store token in localStorage
let authToken = localStorage.getItem('authToken');
let currentUser = JSON.parse(localStorage.getItem('currentUser')) || null;

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    updateAuthUI();
    loadPage('home');
});

// ============ API Functions ============

async function apiCall(endpoint, method = 'GET', body = null) {
    const options = {
        method,
        headers: {
            'Content-Type': 'application/json',
        }
    };

    if (authToken) {
        options.headers['Authorization'] = `Bearer ${authToken}`;
    }

    if (body) {
        options.body = JSON.stringify(body);
    }

    try {
        const response = await fetch(`${API_URL}${endpoint}`, options);
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'API Error');
        }

        return data;
    } catch (error) {
        showAlert(error.message, 'error');
        throw error;
    }
}

// ============ Authentication ============

async function signup(name, email, password, role) {
    try {
        const data = await apiCall('/auth/signup', 'POST', {
            name, email, password, role
        });

        if (data.requiresVerification) {
            // Show email verification form
            showEmailVerification(email);
            showAlert('Verification code sent to your email!', 'success');
        } else {
            // Direct login (shouldn't happen with new flow)
            authToken = data.token;
            currentUser = data.user;
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            showAlert('Signup successful!', 'success');
            updateAuthUI();
            setTimeout(() => loadPage('home'), 1000);
        }
    } catch (error) {
        console.error('Signup error:', error);
    }
}

async function login(email, password) {
    try {
        const data = await apiCall('/auth/login', 'POST', {
            email, password
        });

        if (data.requiresVerification) {
            // Show email verification form
            showEmailVerification(data.email);
            showAlert('Please verify your email first', 'warning');
        } else {
            authToken = data.token;
            currentUser = data.user;
            localStorage.setItem('authToken', authToken);
            localStorage.setItem('currentUser', JSON.stringify(currentUser));
            showAlert('Login successful!', 'success');
            updateAuthUI();
            setTimeout(() => loadPage('home'), 1000);
        }
    } catch (error) {
        console.error('Login error:', error);
    }
}

function logout() {
    authToken = null;
    currentUser = null;
    localStorage.removeItem('authToken');
    localStorage.removeItem('currentUser');
    updateAuthUI();
    loadPage('home');
    showAlert('Logged out successfully', 'success');
}

// ============ Email Verification ============

async function verifyEmail(email, code) {
    try {
        const data = await apiCall('/auth/verify-email', 'POST', {
            email, code
        });

        authToken = data.token;
        currentUser = data.user;

        localStorage.setItem('authToken', authToken);
        localStorage.setItem('currentUser', JSON.stringify(currentUser));

        showAlert('Email verified successfully! Welcome to FPE Marketplace!', 'success');
        hideEmailVerification();
        updateAuthUI();
        setTimeout(() => loadPage('home'), 1000);
    } catch (error) {
        console.error('Verification error:', error);
    }
}

async function resendVerificationCode(email) {
    try {
        await apiCall('/auth/resend-verification', 'POST', { email });
        showAlert('New verification code sent!', 'success');
    } catch (error) {
        console.error('Resend error:', error);
    }
}

function showEmailVerification(email) {
    const modal = document.createElement('div');
    modal.id = 'emailVerificationModal';
    modal.className = 'modal-overlay';
    modal.innerHTML = `
        <div class="modal-content verification-modal">
            <div class="modal-header">
                <h2>Verify Your Email</h2>
                <button class="close-btn" onclick="hideEmailVerification()">&times;</button>
            </div>
            <div class="modal-body">
                <p>We've sent a 6-digit verification code to:</p>
                <p class="email-display">${email}</p>
                <div class="verification-input-group">
                    <input type="text" id="verificationCode" placeholder="Enter 6-digit code" maxlength="6" class="verification-input">
                    <button onclick="submitVerification()" class="verify-btn">Verify</button>
                </div>
                <div class="verification-actions">
                    <button onclick="resendCode()" class="resend-btn">Resend Code</button>
                    <p class="verification-note">Code expires in 10 minutes</p>
                </div>
            </div>
        </div>
    `;

    document.body.appendChild(modal);
    document.getElementById('verificationCode').focus();

    // Auto-submit on 6 digits
    document.getElementById('verificationCode').addEventListener('input', function(e) {
        if (this.value.length === 6) {
            submitVerification();
        }
    });
}

function hideEmailVerification() {
    const modal = document.getElementById('emailVerificationModal');
    if (modal) {
        modal.remove();
    }
}

function submitVerification() {
    const code = document.getElementById('verificationCode').value;
    const email = document.querySelector('.email-display').textContent;
    if (code.length === 6) {
        verifyEmail(email, code);
    } else {
        showAlert('Please enter a valid 6-digit code', 'error');
    }
}

function resendCode() {
    const email = document.querySelector('.email-display').textContent;
    resendVerificationCode(email);
}

function updateAuthUI() {
    const authButtons = document.getElementById('authButtons');
    const userMenu = document.getElementById('userMenu');

    if (authToken && currentUser) {
        if (authButtons) {
            authButtons.innerHTML = `
                <div class="nav-links" style="flex-direction: row;">
                    <span>Welcome, ${currentUser.name}!</span>
                    <a href="#" onclick="loadPage('profile'); return false;">Profile</a>
                    <button class="btn btn-secondary" onclick="logout()">Logout</button>
                </div>
            `;
        }
    } else {
        if (authButtons) {
            authButtons.innerHTML = `
                <button class="btn btn-secondary" onclick="loadPage('login'); return false;">Login</button>
                <button class="btn btn-secondary" onclick="loadPage('signup'); return false;">Sign Up</button>
            `;
        }
    }
}

// ============ Products ============

async function loadProducts() {
    try {
        const products = await apiCall('/products');
        displayProducts(products);
    } catch (error) {
        console.error('Failed to load products:', error);
    }
}

function displayProducts(products) {
    const container = document.getElementById('productsContainer');
    if (!container) return;

    if (products.length === 0) {
        container.innerHTML = '<p>No products available</p>';
        return;
    }

    container.innerHTML = products.map(product => `
        <div class="product-card">
            <div class="product-image">📦</div>
            <div class="product-info">
                <div class="product-category">${product.category}</div>
                <div class="product-name">${product.name}</div>
                <div class="product-seller">By: ${product.sellerId?.name || 'Unknown'}</div>
                <div class="product-price">$${product.price.toFixed(2)}</div>
                <div class="product-stock">Stock: ${product.stock}</div>
                <div class="product-actions">
                    <button class="btn btn-primary" onclick="loadPage('product', '${product._id}')">View</button>
                    ${authToken ? `<button class="btn btn-success" onclick="addToCart('${product._id}')">Add to Cart</button>` : ''}
                </div>
            </div>
        </div>
    `).join('');
}

// ============ Orders ============

async function createOrder(productId, quantity, shippingAddress) {
    if (!authToken) {
        showAlert('Please login to place an order', 'error');
        loadPage('login');
        return;
    }

    try {
        const data = await apiCall('/orders/create', 'POST', {
            productId, quantity, shippingAddress
        });

        showAlert('Order created successfully!', 'success');
        loadPage('orders');
    } catch (error) {
        console.error('Failed to create order:', error);
    }
}

async function loadUserOrders() {
    if (!authToken) {
        document.getElementById('ordersContainer').innerHTML = '<p>Please login to view orders</p>';
        return;
    }

    try {
        const orders = await apiCall('/orders/user/my-orders');
        displayOrders(orders);
    } catch (error) {
        console.error('Failed to load orders:', error);
    }
}

function displayOrders(orders) {
    const container = document.getElementById('ordersContainer');
    if (!container) return;

    if (orders.length === 0) {
        container.innerHTML = '<p>No orders yet</p>';
        return;
    }

    container.innerHTML = `
        <div class="orders-list">
            ${orders.map(order => `
                <div class="order-item">
                    <div class="order-details">
                        <strong>Product:</strong> ${order.productId?.name || 'Unknown'}<br>
                        <strong>Quantity:</strong> ${order.quantity}<br>
                        <strong>Total:</strong> $${order.totalPrice.toFixed(2)}<br>
                        <strong>Date:</strong> ${new Date(order.createdAt).toLocaleDateString()}
                    </div>
                    <span class="order-status ${order.status}">${order.status}</span>
                </div>
            `).join('')}
        </div>
    `;
}

// ============ Cart ============

let cart = JSON.parse(localStorage.getItem('cart')) || [];

function addToCart(productId) {
    cart.push(productId);
    localStorage.setItem('cart', JSON.stringify(cart));
    showAlert('Added to cart!', 'success');
}

function clearCart() {
    cart = [];
    localStorage.setItem('cart', JSON.stringify(cart));
}

// ============ UI Functions ============

function loadPage(page, id = null) {
    const app = document.getElementById('app');
    
    if (page === 'home') {
        app.innerHTML = `
            <div class="hero">
                <h1>Welcome to FPE Marketplace</h1>
                <p>Buy and sell amazing products</p>
            </div>
            <div class="container">
                <h2>Featured Products</h2>
                <div class="products-grid" id="productsContainer">
                    <div class="loading"></div>
                </div>
            </div>
        `;
        loadProducts();
    }
    
    else if (page === 'products') {
        app.innerHTML = `
            <div class="container">
                <h1>All Products</h1>
                <div class="products-grid" id="productsContainer">
                    <div class="loading"></div>
                </div>
            </div>
        `;
        loadProducts();
    }
    
    else if (page === 'login') {
        app.innerHTML = `
            <div class="container">
                <div class="form-container">
                    <h2>Login</h2>
                    <form onsubmit="handleLogin(event)">
                        <div class="form-group">
                            <label>Email</label>
                            <input type="email" id="loginEmail" required>
                        </div>
                        <div class="form-group">
                            <label>Password</label>
                            <input type="password" id="loginPassword" required>
                        </div>
                        <button type="submit" class="btn btn-primary" style="width: 100%;">Login</button>
                    </form>
                    <p style="text-align: center; margin-top: 15px;">
                        Don't have an account? <a href="#" onclick="loadPage('signup'); return false;">Sign up</a>
                    </p>
                </div>
            </div>
        `;
    }
    
    else if (page === 'signup') {
        app.innerHTML = `
            <div class="container">
                <div class="form-container">
                    <h2>Sign Up</h2>
                    <form onsubmit="handleSignup(event)">
                        <div class="form-group">
                            <label>Name</label>
                            <input type="text" id="signupName" required>
                        </div>
                        <div class="form-group">
                            <label>Email</label>
                            <input type="email" id="signupEmail" required>
                        </div>
                        <div class="form-group">
                            <label>Password</label>
                            <input type="password" id="signupPassword" required>
                        </div>
                        <div class="form-group">
                            <label>Role</label>
                            <select id="signupRole">
                                <option value="buyer">Buyer</option>
                                <option value="seller">Seller</option>
                                <option value="both">Buyer & Seller</option>
                            </select>
                        </div>
                        <button type="submit" class="btn btn-primary" style="width: 100%;">Sign Up</button>
                    </form>
                    <p style="text-align: center; margin-top: 15px;">
                        Already have an account? <a href="#" onclick="loadPage('login'); return false;">Login</a>
                    </p>
                </div>
            </div>
        `;
    }
    
    else if (page === 'product') {
        loadProductDetails(id);
    }
    
    else if (page === 'profile') {
        if (!authToken || !currentUser) {
            app.innerHTML = '<div class="container"><p>Please login first</p></div>';
            return;
        }
        
        app.innerHTML = `
            <div class="container">
                <div class="user-panel">
                    <h2>My Profile</h2>
                    <div class="user-info">
                        <div class="info-item">
                            <div class="info-label">Name</div>
                            <div class="info-value">${currentUser.name}</div>
                        </div>
                        <div class="info-item">
                            <div class="info-label">Email</div>
                            <div class="info-value">${currentUser.email}</div>
                        </div>
                        <div class="info-item">
                            <div class="info-label">Role</div>
                            <div class="info-value" style="text-transform: capitalize;">${currentUser.role}</div>
                        </div>
                    </div>
                    
                    ${(currentUser.role === 'seller' || currentUser.role === 'both') ? `
                        <h3>Seller Tools</h3>
                        <button class="btn btn-primary" onclick="loadPage('sell')">Create Product</button>
                    ` : ''}
                    
                    <h3 style="margin-top: 30px;">Recent Orders</h3>
                    <div id="ordersContainer">
                        <div class="loading"></div>
                    </div>
                </div>
            </div>
        `;
        loadUserOrders();
    }
    
    else if (page === 'sell') {
        if (!authToken || (currentUser?.role !== 'seller' && currentUser?.role !== 'both')) {
            app.innerHTML = '<div class="container"><p>Only sellers or buy/sellers can create products</p></div>';
            return;
        }
        
        app.innerHTML = `
            <div class="container">
                <div class="form-container">
                    <h2>Create Product</h2>
                    <form onsubmit="handleCreateProduct(event)">
                        <div class="form-group">
                            <label>Product Name</label>
                            <input type="text" id="productName" required>
                        </div>
                        <div class="form-group">
                            <label>Description</label>
                            <textarea id="productDescription"></textarea>
                        </div>
                        <div class="form-group">
                            <label>Price</label>
                            <input type="number" id="productPrice" step="0.01" required>
                        </div>
                        <div class="form-group">
                            <label>Category</label>
                            <input type="text" id="productCategory" required>
                        </div>
                        <div class="form-group">
                            <label>Stock</label>
                            <input type="number" id="productStock" value="1" required>
                        </div>
                        <button type="submit" class="btn btn-primary" style="width: 100%;">Create Product</button>
                    </form>
                </div>
            </div>
        `;
    }
    
    else if (page === 'about') {
        app.innerHTML = `
            <div class="container">
                <div class="about-page">
                    <h1>About FPE Marketplace</h1>
                    <div class="about-content">
                        <div class="about-section">
                            <h2>Our Mission</h2>
                            <p>FPE Marketplace is a secure and user-friendly platform where buyers and sellers can connect to trade products. We aim to provide a seamless experience for both buyers and sellers in the marketplace.</p>
                        </div>
                        
                        <div class="about-section">
                            <h2>Features</h2>
                            <ul>
                                <li>🔐 Secure user authentication</li>
                                <li>🛒 Easy product browsing and purchasing</li>
                                <li>📦 Order tracking and management</li>
                                <li>⭐ Product reviews and ratings</li>
                                <li>👨‍💼 Seller dashboard for product management</li>
                            </ul>
                        </div>
                        
                        <div class="about-section">
                            <h2>Meet the Creator</h2>
                            <div class="creator-info">
                                <h3>ABDULSALAM MUSTAHA AYOMIDE</h3>
                                <p><strong>Also known as:</strong> Mr. Nobody | Mustey Tech</p>
                                <p><strong>Role:</strong> Full-Stack Developer & Tech Enthusiast</p>
                                <p>Passionate about creating innovative web applications and solving real-world problems through technology.</p>
                                <p><strong>Email:</strong> <a href="mailto:abdulsalammustaphaayomide@gmail.com">abdulsalammustaphaayomide@gmail.com</a></p>
                            </div>
                        </div>
                        
                        <div class="about-section">
                            <h2>Technology Stack</h2>
                            <div class="tech-stack">
                                <span class="tech-badge">Node.js</span>
                                <span class="tech-badge">Express.js</span>
                                <span class="tech-badge">MongoDB</span>
                                <span class="tech-badge">Mongoose</span>
                                <span class="tech-badge">JWT</span>
                                <span class="tech-badge">HTML5</span>
                                <span class="tech-badge">CSS3</span>
                                <span class="tech-badge">JavaScript</span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }
}

// ============ Form Handlers ============

function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value;
    const password = document.getElementById('loginPassword').value;
    login(email, password);
}

function handleSignup(e) {
    e.preventDefault();
    const name = document.getElementById('signupName').value;
    const email = document.getElementById('signupEmail').value;
    const password = document.getElementById('signupPassword').value;
    const role = document.getElementById('signupRole').value;
    signup(name, email, password, role);
}

async function handleCreateProduct(e) {
    e.preventDefault();
    
    if (!authToken) {
        showAlert('Please login first', 'error');
        return;
    }

    const name = document.getElementById('productName').value;
    const description = document.getElementById('productDescription').value;
    const price = parseFloat(document.getElementById('productPrice').value);
    const category = document.getElementById('productCategory').value;
    const stock = parseInt(document.getElementById('productStock').value);

    try {
        await apiCall('/products/create', 'POST', {
            name, description, price, category, stock
        });
        showAlert('Product created successfully!', 'success');
        loadPage('profile');
    } catch (error) {
        console.error('Failed to create product:', error);
    }
}

async function loadProductDetails(productId) {
    try {
        const product = await apiCall(`/products/${productId}`);
        displayProductDetails(product);
    } catch (error) {
        console.error('Failed to load product:', error);
        document.getElementById('app').innerHTML = '<div class="container"><p>Product not found</p></div>';
    }
}

function displayProductDetails(product) {
    const app = document.getElementById('app');
    app.innerHTML = `
        <div class="container">
            <div class="product-detail">
                <div class="product-image-large">📦</div>
                <div class="product-info-detail">
                    <h1>${product.name}</h1>
                    <div class="product-category">${product.category}</div>
                    <div class="product-price">$${product.price.toFixed(2)}</div>
                    <div class="product-stock">Stock: ${product.stock}</div>
                    <div class="product-description">${product.description || 'No description available'}</div>
                    <div class="product-seller">Sold by: ${product.sellerId?.name || 'Unknown'}</div>
                    
                    ${authToken ? `
                        <div class="product-actions">
                            <input type="number" id="orderQuantity" value="1" min="1" max="${product.stock}" style="width: 60px; margin-right: 10px;">
                            <button class="btn btn-success" onclick="placeOrder('${product._id}')">Buy Now</button>
                        </div>
                    ` : '<p>Please <a href="#" onclick="loadPage(\'login\'); return false;">login</a> to purchase</p>'}
                </div>
            </div>
            
            <div class="reviews-section">
                <h3>Reviews</h3>
                <div id="reviewsContainer">
                    ${product.reviews?.length ? product.reviews.map(review => `
                        <div class="review-item">
                            <div class="review-rating">${'⭐'.repeat(review.rating)}</div>
                            <div class="review-comment">${review.comment || 'No comment'}</div>
                            <div class="review-user">By: ${review.userId?.name || 'Anonymous'}</div>
                        </div>
                    `).join('') : '<p>No reviews yet</p>'}
                </div>
                
                ${authToken ? `
                    <div class="add-review">
                        <h4>Add Review</h4>
                        <form onsubmit="addReview(event, '${product._id}')">
                            <div class="form-group">
                                <label>Rating</label>
                                <select id="reviewRating" required>
                                    <option value="5">⭐⭐⭐⭐⭐ (5)</option>
                                    <option value="4">⭐⭐⭐⭐ (4)</option>
                                    <option value="3">⭐⭐⭐ (3)</option>
                                    <option value="2">⭐⭐ (2)</option>
                                    <option value="1">⭐ (1)</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Comment</label>
                                <textarea id="reviewComment"></textarea>
                            </div>
                            <button type="submit" class="btn btn-primary">Submit Review</button>
                        </form>
                    </div>
                ` : ''}
            </div>
        </div>
    `;
}

async function placeOrder(productId) {
    const quantity = parseInt(document.getElementById('orderQuantity').value);
    const shippingAddress = prompt('Enter shipping address:');
    
    if (!shippingAddress) {
        showAlert('Shipping address is required', 'error');
        return;
    }
    
    await createOrder(productId, quantity, shippingAddress);
}

async function addReview(e, productId) {
    e.preventDefault();
    
    const rating = parseInt(document.getElementById('reviewRating').value);
    const comment = document.getElementById('reviewComment').value;
    
    try {
        await apiCall(`/products/${productId}/review`, 'POST', { rating, comment });
        showAlert('Review added successfully!', 'success');
        loadProductDetails(productId); // Reload to show new review
    } catch (error) {
        console.error('Failed to add review:', error);
    }
}

// ============ Alert Function ============

function showAlert(message, type = 'info') {
    const alertBox = document.createElement('div');
    alertBox.className = `alert alert-${type}`;
    alertBox.textContent = message;
    alertBox.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        padding: 15px 20px;
        background: ${type === 'success' ? '#10b981' : type === 'error' ? '#ef4444' : type === 'warning' ? '#f59e0b' : '#3b82f6'};
        color: white;
        border-radius: 6px;
        z-index: 10001;
        font-weight: 500;
        box-shadow: 0 4px 12px rgba(0,0,0,0.15);
        animation: slideIn 0.3s ease-out;
    `;
    
    document.body.appendChild(alertBox);
    
    setTimeout(() => {
        alertBox.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => alertBox.remove(), 300);
    }, 4000);
}

// Add animations to styles if not present
if (!document.querySelector('style[data-alert]')) {
    const style = document.createElement('style');
    style.setAttribute('data-alert', 'true');
    style.textContent = `
        @keyframes slideIn {
            from {
                transform: translateX(400px);
                opacity: 0;
            }
            to {
                transform: translateX(0);
                opacity: 1;
            }
        }
        @keyframes slideOut {
            from {
                transform: translateX(0);
                opacity: 1;
            }
            to {
                transform: translateX(400px);
                opacity: 0;
            }
        }
    `;
    document.head.appendChild(style);
}
