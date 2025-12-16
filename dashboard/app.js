/**
 * Cloud Native Dashboard - JavaScript Application
 * Manages users and products via REST API
 */

// Configuration
const API_BASE_URL = 'http://localhost:8080/api';

// State
let roles = [];
let categories = [];
let currentModalType = null;
let currentEditId = null;

// DOM Elements
const elements = {
    apiStatus: document.getElementById('apiStatus'),
    usersCount: document.getElementById('usersCount'),
    productsCount: document.getElementById('productsCount'),
    rolesCount: document.getElementById('rolesCount'),
    categoriesCount: document.getElementById('categoriesCount'),
    usersTableBody: document.getElementById('usersTableBody'),
    productsTableBody: document.getElementById('productsTableBody'),
    addUserBtn: document.getElementById('addUserBtn'),
    addProductBtn: document.getElementById('addProductBtn'),
    modalOverlay: document.getElementById('modalOverlay'),
    modal: document.getElementById('modal'),
    modalTitle: document.getElementById('modalTitle'),
    modalBody: document.getElementById('modalBody'),
    modalForm: document.getElementById('modalForm'),
    modalClose: document.getElementById('modalClose'),
    modalCancel: document.getElementById('modalCancel'),
    toastContainer: document.getElementById('toastContainer')
};

// =====================================================
// API Functions
// =====================================================

async function fetchAPI(endpoint, options = {}) {
    try {
        const response = await fetch(`${API_BASE_URL}${endpoint}`, {
            ...options,
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || 'API Error');
        }

        return data;
    } catch (error) {
        console.error('API Error:', error);
        throw error;
    }
}

// =====================================================
// Users Functions
// =====================================================

async function loadUsers() {
    try {
        const data = await fetchAPI('/users');
        const users = data.data || [];

        elements.usersCount.textContent = users.length;
        renderUsersTable(users);

        return users;
    } catch (error) {
        elements.usersTableBody.innerHTML = `
            <tr class="empty-state">
                <td colspan="6">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"/>
                        <line x1="12" y1="8" x2="12" y2="12"/>
                        <line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    <p>Failed to load users</p>
                </td>
            </tr>
        `;
        throw error;
    }
}

function renderUsersTable(users) {
    if (users.length === 0) {
        elements.usersTableBody.innerHTML = `
            <tr class="empty-state">
                <td colspan="6">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
                        <circle cx="9" cy="7" r="4"/>
                    </svg>
                    <p>No users found</p>
                </td>
            </tr>
        `;
        return;
    }

    elements.usersTableBody.innerHTML = users.map(user => `
        <tr data-id="${user.id}">
            <td>#${user.id}</td>
            <td>${escapeHtml(user.name)}</td>
            <td>${escapeHtml(user.email)}</td>
            <td><span class="badge badge-${(user.role_name || 'user').toLowerCase()}">${user.role_name || 'User'}</span></td>
            <td>${formatDate(user.created_at)}</td>
            <td class="actions">
                <button class="btn btn-icon btn-secondary" onclick="editUser(${user.id})" title="Edit">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                    </svg>
                </button>
                <button class="btn btn-icon btn-danger" onclick="deleteUser(${user.id})" title="Delete">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                    </svg>
                </button>
            </td>
        </tr>
    `).join('');
}

async function createUser(userData) {
    const data = await fetchAPI('/users', {
        method: 'POST',
        body: JSON.stringify(userData)
    });
    showToast('User created successfully!', 'success');
    await loadUsers();
    return data;
}

async function updateUser(id, userData) {
    const data = await fetchAPI(`/users/${id}`, {
        method: 'PUT',
        body: JSON.stringify(userData)
    });
    showToast('User updated successfully!', 'success');
    await loadUsers();
    return data;
}

async function deleteUser(id) {
    if (!confirm('Are you sure you want to delete this user?')) return;

    try {
        await fetchAPI(`/users/${id}`, { method: 'DELETE' });
        showToast('User deleted successfully!', 'success');
        await loadUsers();
    } catch (error) {
        showToast('Failed to delete user', 'error');
    }
}

function editUser(id) {
    const row = document.querySelector(`tr[data-id="${id}"]`);
    if (!row) return;

    const cells = row.querySelectorAll('td');
    const name = cells[1].textContent;
    const email = cells[2].textContent;
    const roleBadge = cells[3].querySelector('.badge');
    const roleName = roleBadge ? roleBadge.textContent.toLowerCase() : 'user';
    const role = roles.find(r => r.name.toLowerCase() === roleName);

    currentEditId = id;
    openModal('user', { name, email, role_id: role?.id || 2 });
}

// =====================================================
// Products Functions
// =====================================================

async function loadProducts() {
    try {
        const data = await fetchAPI('/products');
        const products = data.data || [];

        elements.productsCount.textContent = products.length;
        renderProductsTable(products);

        return products;
    } catch (error) {
        elements.productsTableBody.innerHTML = `
            <tr class="empty-state">
                <td colspan="6">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <circle cx="12" cy="12" r="10"/>
                        <line x1="12" y1="8" x2="12" y2="12"/>
                        <line x1="12" y1="16" x2="12.01" y2="16"/>
                    </svg>
                    <p>Failed to load products</p>
                </td>
            </tr>
        `;
        throw error;
    }
}

function renderProductsTable(products) {
    if (products.length === 0) {
        elements.productsTableBody.innerHTML = `
            <tr class="empty-state">
                <td colspan="6">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
                        <line x1="3" y1="6" x2="21" y2="6"/>
                    </svg>
                    <p>No products found</p>
                </td>
            </tr>
        `;
        return;
    }

    elements.productsTableBody.innerHTML = products.map(product => {
        const stockClass = product.stock < 10 ? 'low' : product.stock < 50 ? 'medium' : 'high';
        return `
            <tr data-id="${product.id}">
                <td>#${product.id}</td>
                <td>${escapeHtml(product.name)}</td>
                <td><span class="badge badge-category">${product.category_name || 'N/A'}</span></td>
                <td><span class="price">€${parseFloat(product.price).toFixed(2)}</span></td>
                <td><span class="stock ${stockClass}">${product.stock} units</span></td>
                <td class="actions">
                    <button class="btn btn-icon btn-secondary" onclick="editProduct(${product.id})" title="Edit">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                    </button>
                    <button class="btn btn-icon btn-danger" onclick="deleteProduct(${product.id})" title="Delete">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"/>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                        </svg>
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

async function createProduct(productData) {
    const data = await fetchAPI('/products', {
        method: 'POST',
        body: JSON.stringify(productData)
    });
    showToast('Product created successfully!', 'success');
    await loadProducts();
    return data;
}

async function updateProduct(id, productData) {
    const data = await fetchAPI(`/products/${id}`, {
        method: 'PUT',
        body: JSON.stringify(productData)
    });
    showToast('Product updated successfully!', 'success');
    await loadProducts();
    return data;
}

async function deleteProduct(id) {
    if (!confirm('Are you sure you want to delete this product?')) return;

    try {
        await fetchAPI(`/products/${id}`, { method: 'DELETE' });
        showToast('Product deleted successfully!', 'success');
        await loadProducts();
    } catch (error) {
        showToast('Failed to delete product', 'error');
    }
}

function editProduct(id) {
    const row = document.querySelector(`#productsTableBody tr[data-id="${id}"]`);
    if (!row) return;

    const cells = row.querySelectorAll('td');
    const name = cells[1].textContent;
    const categoryBadge = cells[2].querySelector('.badge');
    const categoryName = categoryBadge ? categoryBadge.textContent : '';
    const category = categories.find(c => c.name === categoryName);
    const price = cells[3].querySelector('.price').textContent.replace('€', '');
    const stock = cells[4].querySelector('.stock').textContent.replace(' units', '');

    currentEditId = id;
    openModal('product', {
        name,
        category_id: category?.id || 1,
        price: parseFloat(price),
        stock: parseInt(stock),
        description: ''
    });
}

// =====================================================
// Roles & Categories
// =====================================================

async function loadRoles() {
    try {
        const data = await fetchAPI('/roles');
        roles = data.data || [];
        elements.rolesCount.textContent = roles.length;
        return roles;
    } catch (error) {
        console.error('Failed to load roles:', error);
        roles = [
            { id: 1, name: 'admin' },
            { id: 2, name: 'user' },
            { id: 3, name: 'moderator' }
        ];
        elements.rolesCount.textContent = roles.length;
        return roles;
    }
}

async function loadCategories() {
    try {
        const data = await fetchAPI('/categories');
        categories = data.data || [];
        elements.categoriesCount.textContent = categories.length;
        return categories;
    } catch (error) {
        console.error('Failed to load categories:', error);
        categories = [
            { id: 1, name: 'Électronique' },
            { id: 2, name: 'Vêtements' },
            { id: 3, name: 'Alimentation' },
            { id: 4, name: 'Maison' },
            { id: 5, name: 'Sport' }
        ];
        elements.categoriesCount.textContent = categories.length;
        return categories;
    }
}

// =====================================================
// Modal Functions
// =====================================================

function openModal(type, data = {}) {
    currentModalType = type;

    if (type === 'user') {
        elements.modalTitle.textContent = currentEditId ? 'Edit User' : 'Add New User';
        elements.modalBody.innerHTML = `
            <div class="form-group">
                <label for="userName">Name</label>
                <input type="text" id="userName" name="name" value="${escapeHtml(data.name || '')}" placeholder="Enter name" required>
            </div>
            <div class="form-group">
                <label for="userEmail">Email</label>
                <input type="email" id="userEmail" name="email" value="${escapeHtml(data.email || '')}" placeholder="Enter email" required>
            </div>
            <div class="form-group">
                <label for="userRole">Role</label>
                <select id="userRole" name="role_id" required>
                    ${roles.map(role => `
                        <option value="${role.id}" ${data.role_id == role.id ? 'selected' : ''}>
                            ${role.name.charAt(0).toUpperCase() + role.name.slice(1)}
                        </option>
                    `).join('')}
                </select>
            </div>
        `;
    } else if (type === 'product') {
        elements.modalTitle.textContent = currentEditId ? 'Edit Product' : 'Add New Product';
        elements.modalBody.innerHTML = `
            <div class="form-group">
                <label for="productName">Name</label>
                <input type="text" id="productName" name="name" value="${escapeHtml(data.name || '')}" placeholder="Enter product name" required>
            </div>
            <div class="form-group">
                <label for="productDescription">Description</label>
                <textarea id="productDescription" name="description" rows="3" placeholder="Enter description">${escapeHtml(data.description || '')}</textarea>
            </div>
            <div class="form-group">
                <label for="productCategory">Category</label>
                <select id="productCategory" name="category_id" required>
                    ${categories.map(cat => `
                        <option value="${cat.id}" ${data.category_id == cat.id ? 'selected' : ''}>
                            ${cat.name}
                        </option>
                    `).join('')}
                </select>
            </div>
            <div class="form-group">
                <label for="productPrice">Price (€)</label>
                <input type="number" id="productPrice" name="price" value="${data.price || ''}" placeholder="0.00" step="0.01" min="0" required>
            </div>
            <div class="form-group">
                <label for="productStock">Stock</label>
                <input type="number" id="productStock" name="stock" value="${data.stock || 0}" placeholder="0" min="0" required>
            </div>
        `;
    }

    elements.modalOverlay.classList.add('active');

    // Focus first input
    setTimeout(() => {
        const firstInput = elements.modalBody.querySelector('input');
        if (firstInput) firstInput.focus();
    }, 100);
}

function closeModal() {
    elements.modalOverlay.classList.remove('active');
    currentModalType = null;
    currentEditId = null;
    elements.modalForm.reset();
}

async function handleFormSubmit(e) {
    e.preventDefault();

    const formData = new FormData(e.target);
    const data = Object.fromEntries(formData);

    // Convert numeric fields
    if (data.role_id) data.role_id = parseInt(data.role_id);
    if (data.category_id) data.category_id = parseInt(data.category_id);
    if (data.price) data.price = parseFloat(data.price);
    if (data.stock) data.stock = parseInt(data.stock);

    try {
        if (currentModalType === 'user') {
            if (currentEditId) {
                await updateUser(currentEditId, data);
            } else {
                await createUser(data);
            }
        } else if (currentModalType === 'product') {
            if (currentEditId) {
                await updateProduct(currentEditId, data);
            } else {
                await createProduct(data);
            }
        }
        closeModal();
    } catch (error) {
        showToast(error.message || 'An error occurred', 'error');
    }
}

// =====================================================
// Toast Notifications
// =====================================================

function showToast(message, type = 'info') {
    const icons = {
        success: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>',
        error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
        info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
    };

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `${icons[type] || icons.info}<span>${escapeHtml(message)}</span>`;

    elements.toastContainer.appendChild(toast);

    setTimeout(() => toast.remove(), 3000);
}

// =====================================================
// API Status Check
// =====================================================

async function checkApiStatus() {
    const statusDot = elements.apiStatus.querySelector('.status-dot');
    const statusText = elements.apiStatus.querySelector('.status-text');

    try {
        const response = await fetch('http://localhost:8080/health');
        const data = await response.json();

        if (data.status === 'healthy') {
            statusDot.className = 'status-dot connected';
            statusText.textContent = 'Connected';
            return true;
        }
    } catch (error) {
        statusDot.className = 'status-dot error';
        statusText.textContent = 'Disconnected';
        return false;
    }

    return false;
}

// =====================================================
// Utility Functions
// =====================================================

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
}

// =====================================================
// Event Listeners
// =====================================================

elements.addUserBtn.addEventListener('click', () => {
    currentEditId = null;
    openModal('user');
});

elements.addProductBtn.addEventListener('click', () => {
    currentEditId = null;
    openModal('product');
});

elements.modalClose.addEventListener('click', closeModal);
elements.modalCancel.addEventListener('click', closeModal);

elements.modalOverlay.addEventListener('click', (e) => {
    if (e.target === elements.modalOverlay) closeModal();
});

elements.modalForm.addEventListener('submit', handleFormSubmit);

// Close modal on Escape key
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && elements.modalOverlay.classList.contains('active')) {
        closeModal();
    }
});

// =====================================================
// Initialization
// =====================================================

async function init() {
    console.log('🚀 Cloud Native Dashboard starting...');

    // Check API
    const isConnected = await checkApiStatus();

    if (isConnected) {
        // Load reference data
        await Promise.all([loadRoles(), loadCategories()]);

        // Load main data
        await Promise.all([loadUsers(), loadProducts()]);

        showToast('Dashboard loaded successfully!', 'success');
    } else {
        showToast('Cannot connect to API. Is the server running?', 'error');
    }

    // Periodic status check
    setInterval(checkApiStatus, 30000);
}

// Start the app
init();
