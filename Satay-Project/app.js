/* ==========================================================================
   SATE NUSANTARA — 3D GRAPHICS & APPLICATION LOGIC
   ========================================================================== */

// --- Global Config & Constants ---
const BASE_PRICE_PER_SKEWER = 2500; // Rp 2.500 per skewer
const FLAVOR_ADDON = {
    asin: 0,
    manis: 500, // +Rp 500/skewer
    pedas: 300  // +Rp 300/skewer
};
const TOPPING_PRICES = {
    bawang: 2000,
    cabe: 1500,
    timun: 2000,
    lontong: 5000
};

const FLAVOR_NAMES = {
    asin: "Sate Asin Original",
    manis: "Sate Manis Kacang",
    pedas: "Sate Asin Pedas"
};

// --- App State ---
let currentFlavor = 'asin';
let currentQty = 10;
let selectedToppings = ['bawang', 'timun'];
let cart = [];
let nextPortionId = 1;

// --- Three.js Globals ---
let scene, camera, renderer, controls;
let smokeParticles = [], emberParticles = [], effectParticles = [];
let skewersGroup, toppingsGroup, riceGroup;
let woodPlate, bananaLeaf;
let isSmokeActive = true;
let isAutoRotate = true;
let chickenMaterials = {};
let cucumberTexture, woodTexture, bananaLeafTexture;

// --- DOM Elements ---
const canvasContainer = document.getElementById('canvas-container');
const threeCanvas = document.getElementById('three-canvas');
const customizerPriceText = document.getElementById('customizer-price-text');
const btnAddPortion = document.getElementById('btn-add-portion');
const cartList = document.getElementById('cart-list');
const emptyCartEl = document.getElementById('empty-cart');
const totalSkewersCount = document.getElementById('total-skewers-count');
const totalPriceText = document.getElementById('total-price-text');
const btnCheckout = document.getElementById('btn-checkout');
const statusFlavorName = document.getElementById('status-flavor-name');
const statusQtyCount = document.getElementById('status-qty-count');
const btnToggleSmoke = document.getElementById('btn-toggle-smoke');
const btnToggleRotate = document.getElementById('btn-toggle-rotate');
const loaderOverlay = document.getElementById('loader');
const checkoutModal = document.getElementById('checkout-modal');
const modalTotalPrice = document.getElementById('modal-total-price');
const btnCloseModal = document.getElementById('btn-close-modal');

// ==========================================================================
// 1. APPLICATION INITIALIZATION
// ==========================================================================

window.addEventListener('DOMContentLoaded', () => {
    // 1. Setup Three.js 3D Scene
    init3DScene();
    
    // 2. Setup UI Controls
    initUIControls();
    
    // 3. Generate Materials
    initProceduralTextures();
    
    // 4. Build Environment & Base Plate
    buildFoodPlating();
    
    // 5. Initial Satay Render
    updateSatayPlate(false); // Draw initial satay without spawning sound/delay
    
    // Start Rendering Loop
    animate();
    
    // 6. Hide Loader with transition
    setTimeout(() => {
        gsap.to(loaderOverlay, {
            opacity: 0,
            duration: 0.6,
            onComplete: () => {
                loaderOverlay.style.display = 'none';
            }
        });
    }, 1500);

    // 7. Update pricing calculations
    recalculateCustomizerPrice();
    updateCartUI();
});

// ==========================================================================
// 2. UI CONTROLS & EVENT LISTENERS
// ==========================================================================

function initUIControls() {
    // Flavor Button Listeners
    document.querySelectorAll('.flavor-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const button = e.currentTarget;
            document.querySelectorAll('.flavor-btn').forEach(b => b.classList.remove('active'));
            button.classList.add('active');
            
            const newFlavor = button.dataset.flavor;
            if (newFlavor !== currentFlavor) {
                currentFlavor = newFlavor;
                statusFlavorName.textContent = FLAVOR_NAMES[currentFlavor];
                
                // Trigger transition particle effects
                if (currentFlavor === 'manis') {
                    triggerSaucePourAnimation();
                } else if (currentFlavor === 'pedas') {
                    triggerChiliSprinkleAnimation();
                }
                
                updateSatayPlate(true); // Redraw with style change
                recalculateCustomizerPrice();
            }
        });
    });

    // Quantity Button Listeners
    document.querySelectorAll('.qty-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const button = e.currentTarget;
            document.querySelectorAll('.qty-btn').forEach(b => b.classList.remove('active'));
            button.classList.add('active');
            
            const newQty = parseInt(button.dataset.qty);
            if (newQty !== currentQty) {
                currentQty = newQty;
                statusQtyCount.textContent = `${currentQty} Tusuk`;
                updateSatayPlate(true); // Redraw and animate spawning
                recalculateCustomizerPrice();
            }
        });
    });

    // Toppings Checkbox Listeners
    document.querySelectorAll('.topping-checkbox input').forEach(checkbox => {
        checkbox.addEventListener('change', () => {
            selectedToppings = [];
            document.querySelectorAll('.topping-checkbox input:checked').forEach(cb => {
                selectedToppings.push(cb.value);
            });
            updateToppingsOnPlate();
            recalculateCustomizerPrice();
        });
    });

    // Add Portion Action
    btnAddPortion.addEventListener('click', () => {
        addPortionToCart();
        
        // Visual indicator on add (canvas pulse)
        gsap.fromTo(camera.position, 
            { y: camera.position.y }, 
            { y: camera.position.y - 0.2, duration: 0.15, yoyo: true, repeat: 1, ease: "power2.out" }
        );
    });

    // Smoke Toggle Action
    btnToggleSmoke.classList.add('active');
    btnToggleSmoke.addEventListener('click', () => {
        isSmokeActive = !isSmokeActive;
        btnToggleSmoke.classList.toggle('active', isSmokeActive);
    });

    // Auto Rotate Toggle Action
    btnToggleRotate.classList.add('active');
    btnToggleRotate.addEventListener('click', () => {
        isAutoRotate = !isAutoRotate;
        btnToggleRotate.classList.toggle('active', isAutoRotate);
        controls.autoRotate = isAutoRotate;
    });

    // Checkout Action
    btnCheckout.addEventListener('click', () => {
        if (cart.length === 0) return;
        
        // Get overall total price
        const total = calculateCartTotal();
        modalTotalPrice.textContent = formatRupiah(total);
        
        // Show success modal
        checkoutModal.classList.add('active');
        triggerEmberCheckoutFX();
    });

    // Close Modal Action
    btnCloseModal.addEventListener('click', () => {
        checkoutModal.classList.remove('active');
        // Clear cart after checkout
        cart = [];
        updateCartUI();
        updateSatayPlate(true);
    });
}

function recalculateCustomizerPrice() {
    let pricePerSkewer = BASE_PRICE_PER_SKEWER + FLAVOR_ADDON[currentFlavor];
    let customizerTotal = pricePerSkewer * currentQty;
    
    // Add toppings
    selectedToppings.forEach(top => {
        customizerTotal += TOPPING_PRICES[top];
    });

    // Animate customizer price display
    animatePriceCounter(customizerPriceText, customizerTotal);
}

function formatRupiah(number) {
    return new Intl.NumberFormat('id-ID', {
        style: 'currency',
        currency: 'IDR',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
    }).format(number).replace("IDR", "Rp");
}

function animatePriceCounter(element, targetVal) {
    const currentVal = parseInt(element.textContent.replace(/[^0-9]/g, '')) || 0;
    const obj = { val: currentVal };
    
    gsap.to(obj, {
        val: targetVal,
        duration: 0.5,
        ease: "power2.out",
        onUpdate: () => {
            element.textContent = formatRupiah(Math.round(obj.val));
        }
    });
}

// ==========================================================================
// 3. CART SYSTEM & PORTIONS MANAGEMENT
// ==========================================================================

function addPortionToCart() {
    let pricePerSkewer = BASE_PRICE_PER_SKEWER + FLAVOR_ADDON[currentFlavor];
    let itemSubtotal = pricePerSkewer * currentQty;
    
    selectedToppings.forEach(top => {
        itemSubtotal += TOPPING_PRICES[top];
    });

    const portion = {
        id: nextPortionId++,
        flavor: currentFlavor,
        flavorName: FLAVOR_NAMES[currentFlavor],
        qty: currentQty,
        toppings: [...selectedToppings],
        subtotal: itemSubtotal
    };

    cart.push(portion);
    updateCartUI();
}

function removePortionFromCart(id) {
    const card = document.querySelector(`.cart-item[data-id="${id}"]`);
    if (!card) return;

    // Animate deletion
    gsap.to(card, {
        height: 0,
        opacity: 0,
        paddingTop: 0,
        paddingBottom: 0,
        marginTop: 0,
        marginBottom: 0,
        duration: 0.4,
        ease: "power2.out",
        onComplete: () => {
            cart = cart.filter(item => item.id !== id);
            updateCartUI();
        }
    });
}

function calculateCartTotal() {
    return cart.reduce((total, item) => total + item.subtotal, 0);
}

function calculateTotalSkewers() {
    return cart.reduce((total, item) => total + item.qty, 0);
}

function updateCartUI() {
    // 1. Clear items list, keeping empty state if necessary
    const items = cartList.querySelectorAll('.cart-item');
    items.forEach(el => el.remove());

    if (cart.length === 0) {
        emptyCartEl.style.display = 'flex';
        btnCheckout.disabled = true;
        
        animatePriceCounter(totalPriceText, 0);
        totalSkewersCount.textContent = "0 Tusuk";
        return;
    }

    emptyCartEl.style.display = 'none';
    btnCheckout.disabled = false;

    // 2. Generate cards for each item
    cart.forEach(item => {
        const card = document.createElement('div');
        card.className = 'cart-item';
        card.dataset.id = item.id;
        
        // Generate topping tags HTML
        let toppingsHTML = '';
        if (item.toppings.length > 0) {
            toppingsHTML = `
                <div class="cart-item-details">
                    <div class="cart-item-toppings">
                        ${item.toppings.map(t => `<span class="topping-tag">${getFriendlyToppingName(t)}</span>`).join('')}
                    </div>
                </div>
            `;
        } else {
            toppingsHTML = `
                <div class="cart-item-details">
                    <span class="topping-tag" style="background:transparent; border:none; padding-left:0;">Tanpa Pelengkap</span>
                </div>
            `;
        }

        card.innerHTML = `
            <div class="cart-item-header">
                <div class="cart-item-title-wrap">
                    <span class="cart-item-name">${item.flavorName}</span>
                    <span class="cart-item-qty">${item.qty} Tusuk</span>
                </div>
                <button class="cart-item-remove" onclick="removePortionFromCart(${item.id})">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </div>
            ${toppingsHTML}
            <div class="cart-item-subtotal-row">
                <span class="subtotal-label">Subtotal</span>
                <span class="cart-item-subtotal">${formatRupiah(item.subtotal)}</span>
            </div>
        `;

        cartList.appendChild(card);
        
        // Animate expand
        gsap.from(card, {
            height: 0,
            opacity: 0,
            paddingTop: 0,
            paddingBottom: 0,
            duration: 0.4,
            ease: "back.out(1.2)"
        });
    });

    // 3. Update summary numbers
    const overallTotal = calculateCartTotal();
    const skewersTotal = calculateTotalSkewers();
    
    animatePriceCounter(totalPriceText, overallTotal);
    totalSkewersCount.textContent = `${skewersTotal} Tusuk`;
}

function getFriendlyToppingName(top) {
    const names = {
        bawang: "Bawang Goreng",
        cabe: "Cabai Rawit",
        timun: "Acar Timun",
        lontong: "Lontong"
    };
    return names[top] || top;
}

// ==========================================================================
// 4. THREE.JS ENGINE SETUP
// ==========================================================================

function init3DScene() {
    // 1. Create Scene
    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0a0a0b, 0.15);

    // 2. Create Camera with top-down 35 deg angle
    // Math.sin(35deg) = 0.57, Math.cos(35deg) = 0.81
    // Place camera at offset
    camera = new THREE.PerspectiveCamera(40, canvasContainer.clientWidth / canvasContainer.clientHeight, 0.1, 100);
    camera.position.set(0, 1.8, 2.5); // Cinematic tilt down

    // 3. Create WebGL Renderer with Shadows
    renderer = new THREE.WebGLRenderer({
        canvas: threeCanvas,
        antialias: true,
        alpha: true
    });
    renderer.setSize(canvasContainer.clientWidth, canvasContainer.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    // 4. Camera Orbit Controls
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2.3; // Limit looking below plate
    controls.minPolarAngle = Math.PI / 6;   // Limit overhead camera angle
    controls.minDistance = 1.5;
    controls.maxDistance = 4.0;
    controls.target.set(0, 0, 0); // Focus on plate
    controls.autoRotate = isAutoRotate;
    controls.autoRotateSpeed = 0.6; // Soft cinematic spin

    // 5. Lighting Setup (Cinematic Gourmet Commercial Style)
    // Key Light: warm main yellow light
    const keyLight = new THREE.DirectionalLight(0xffeedd, 1.5);
    keyLight.position.set(2, 4, 3);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.bias = -0.001;
    scene.add(keyLight);

    // Rim Light: warm orange accent from back-left
    const rimLight = new THREE.DirectionalLight(0xff5500, 2.2);
    rimLight.position.set(-3, 2, -2);
    scene.add(rimLight);

    // Fill Light: soft blue-grey ambient
    const fillLight = new THREE.DirectionalLight(0xaaccff, 0.4);
    fillLight.position.set(-2, 1, 2);
    scene.add(fillLight);

    // Ambient light for dark areas shadows
    const ambientLight = new THREE.AmbientLight(0xffd5b5, 0.12);
    scene.add(ambientLight);

    // Group containers for easy clearance
    skewersGroup = new THREE.Group();
    toppingsGroup = new THREE.Group();
    riceGroup = new THREE.Group();
    scene.add(skewersGroup);
    scene.add(toppingsGroup);
    scene.add(riceGroup);

    // 6. Particle Systems
    initSmokeParticles();
    initEmberParticles();

    // 7. Event listeners
    window.addEventListener('resize', onWindowResize);
    
}

function onWindowResize() {
    camera.aspect = canvasContainer.clientWidth / canvasContainer.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(canvasContainer.clientWidth, canvasContainer.clientHeight);
}

// ==========================================================================
// 5. PROCEDURAL TEXTURE GENERATION
// ==========================================================================

function initProceduralTextures() {
    // 1. Generate Wood Grain Texture
    woodTexture = generateWoodTexture();
    
    // 2. Generate Banana Leaf Texture
    bananaLeafTexture = generateBananaLeafTexture();

    // 3. Generate Cucumber Slice Texture
    cucumberTexture = generateCucumberTexture();

    // 4. Pre-generate Chicken Materials for 3 states
    chickenMaterials['asin'] = new THREE.MeshStandardMaterial({
        map: generateChickenTexture('asin'),
        roughness: 0.65,
        metalness: 0.1,
        bumpMap: generateChickenBumpMap(),
        bumpScale: 0.015
    });

    chickenMaterials['manis'] = new THREE.MeshStandardMaterial({
        map: generateChickenTexture('manis'),
        roughness: 0.25, // Shiny glossy glaze
        metalness: 0.05,
        bumpMap: generateChickenBumpMap(true), // Bumpy sauce granules
        bumpScale: 0.02
    });

    chickenMaterials['pedas'] = new THREE.MeshStandardMaterial({
        map: generateChickenTexture('pedas'),
        roughness: 0.8, // Dusty matte coating
        metalness: 0.0,
        bumpMap: generateChickenBumpMap(),
        bumpScale: 0.018
    });
}

// Procedural Canvas Wood Grain
function generateWoodTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    
    // Teak wood warm brown bases
    ctx.fillStyle = '#613414';
    ctx.fillRect(0, 0, 512, 512);
    
    // Concentric grain circles
    ctx.strokeStyle = '#3d1d06';
    ctx.lineWidth = 1.2;
    for (let r = 5; r < 600; r += 4 + Math.random() * 5) {
        ctx.beginPath();
        // Perturb the center coordinates dynamically to mimic natural uneven grain rings
        const cx = 256 + Math.sin(r * 0.08) * 12;
        const cy = 256 + Math.cos(r * 0.08) * 12;
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
    }
    
    // Fine micro fiber streaks (vertical radial blend)
    for (let i = 0; i < 6000; i++) {
        const x = Math.random() * 512;
        const y = Math.random() * 512;
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.03)';
        ctx.fillRect(x, y, 1 + Math.random()*2, 1 + Math.random()*2);
    }
    
    const tex = new THREE.CanvasTexture(canvas);
    return tex;
}

// Procedural Canvas Banana Leaf
function generateBananaLeafTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    
    // Dark lush forest green base
    ctx.fillStyle = '#1c4714';
    ctx.fillRect(0, 0, 512, 512);
    
    // Thick center Midrib vein
    const grad = ctx.createLinearGradient(246, 0, 266, 0);
    grad.addColorStop(0, '#3a7d2c');
    grad.addColorStop(0.5, '#5aa648');
    grad.addColorStop(1, '#2c6320');
    ctx.fillStyle = grad;
    ctx.fillRect(246, 0, 20, 512);
    
    // Micro parallel diagonal veins
    ctx.strokeStyle = 'rgba(74, 148, 56, 0.35)';
    ctx.lineWidth = 1.0;
    for (let y = -50; y < 562; y += 3) {
        // Draw diagonal veins out from midrib
        // Left leaf veins
        ctx.beginPath();
        ctx.moveTo(246, y);
        ctx.lineTo(0, y - 90);
        ctx.stroke();
        
        // Right leaf veins
        ctx.beginPath();
        ctx.moveTo(266, y);
        ctx.lineTo(512, y - 90);
        ctx.stroke();
    }
    
    // Highlights and darker leaf folds
    for (let i = 0; i < 30; i++) {
        const y = Math.random() * 512;
        const h = 20 + Math.random() * 40;
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.08)';
        ctx.fillRect(0, y, 512, h);
    }
    
    const tex = new THREE.CanvasTexture(canvas);
    return tex;
}

// Procedural Canvas Cucumber Slice
function generateCucumberTexture() {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    
    // 1. Dark green skin rim
    ctx.fillStyle = '#0b260b';
    ctx.beginPath();
    ctx.arc(128, 128, 128, 0, Math.PI * 2);
    ctx.fill();
    
    // 2. Light pale-green flesh
    ctx.fillStyle = '#dbf2db';
    ctx.beginPath();
    ctx.arc(128, 128, 114, 0, Math.PI * 2);
    ctx.fill();
    
    // 3. Soft yellow-green core seeds area
    ctx.fillStyle = '#e4f7e4';
    ctx.beginPath();
    ctx.arc(128, 128, 70, 0, Math.PI * 2);
    ctx.fill();
    
    // 4. Draw seed pods
    ctx.fillStyle = 'rgba(11, 38, 11, 0.16)';
    for(let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
        const sx = 128 + Math.cos(a) * 44;
        const sy = 128 + Math.sin(a) * 44;
        
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(a + Math.PI/2);
        ctx.beginPath();
        // Seed oval shapes
        ctx.ellipse(0, 0, 4, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }
    
    // 5. Fibrous veins outwards
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 0.8;
    for(let a = 0; a < Math.PI * 2; a += Math.PI / 16) {
        ctx.beginPath();
        ctx.moveTo(128 + Math.cos(a)*70, 128 + Math.sin(a)*70);
        ctx.lineTo(128 + Math.cos(a)*110, 128 + Math.sin(a)*110);
        ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    return tex;
}

// Procedural Canvas Chicken Flesh and Grill spots
function generateChickenTexture(flavor) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    
    if (flavor === 'asin') {
        // Base cooked savory golden brown
        ctx.fillStyle = '#e2b380';
        ctx.fillRect(0, 0, 256, 256);
        
        // Fibers lines
        ctx.strokeStyle = '#c6925c';
        ctx.lineWidth = 1;
        for (let i = 0; i < 40; i++) {
            ctx.beginPath();
            ctx.moveTo(0, Math.random() * 256);
            ctx.lineTo(256, Math.random() * 256);
            ctx.stroke();
        }
        
        // Char grill marks
        for (let i = 0; i < 16; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            const r = 6 + Math.random() * 12;
            
            const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
            grad.addColorStop(0, '#0c0704');  // Pure carbon center
            grad.addColorStop(0.35, '#44200b'); // Grilled brown
            grad.addColorStop(1, 'rgba(226,179,128,0)');
            
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    } 
    else if (flavor === 'manis') {
        // Thick glaze peanut sauce
        ctx.fillStyle = '#4c260f';
        ctx.fillRect(0, 0, 256, 256);
        
        // Grainy peanuts
        for (let i = 0; i < 350; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            ctx.fillStyle = Math.random() > 0.65 ? '#c48f5a' : '#874f26';
            ctx.beginPath();
            ctx.arc(x, y, 1 + Math.random()*2, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // Soy glaze stripes (Kecap Manis swirls)
        ctx.strokeStyle = '#1a0801';
        ctx.lineWidth = 3.5;
        for (let i = 0; i < 8; i++) {
            ctx.beginPath();
            ctx.moveTo(Math.random()*256, 0);
            ctx.bezierCurveTo(Math.random()*256, Math.random()*256, Math.random()*256, Math.random()*256, Math.random()*256, 256);
            ctx.stroke();
        }
    } 
    else if (flavor === 'pedas') {
        // Red chili dust accumulation
        ctx.fillStyle = '#cd733b';
        ctx.fillRect(0, 0, 256, 256);
        
        // Char burns
        for (let i = 0; i < 10; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            const r = 5 + Math.random() * 8;
            const grad = ctx.createRadialGradient(x, y, 1, x, y, r);
            grad.addColorStop(0, '#0d0705');
            grad.addColorStop(1, 'rgba(205,115,59,0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
        
        // Chili flakes speckles
        for (let i = 0; i < 750; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            ctx.fillStyle = Math.random() > 0.55 ? '#b80f0f' : '#fa4d0f';
            ctx.fillRect(x, y, 1 + Math.random()*2, 1 + Math.random()*2);
        }
        
        // Dark dried chili pieces
        for (let i = 0; i < 80; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            ctx.fillStyle = '#6b0000';
            ctx.fillRect(x, y, 2 + Math.random()*2, 1 + Math.random()*1);
        }
    }
    
    const tex = new THREE.CanvasTexture(canvas);
    return tex;
}

// Procedural Canvas bump/normal map
function generateChickenBumpMap(isManis = false) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    
    ctx.fillStyle = '#808080'; // neutral bump
    ctx.fillRect(0, 0, 256, 256);
    
    if (isManis) {
        // High granular bumpiness (peanut bits)
        for (let i = 0; i < 350; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            const r = 1 + Math.random()*2;
            const grad = ctx.createRadialGradient(x, y, 0.1, x, y, r);
            grad.addColorStop(0, '#ffffff'); // peak
            grad.addColorStop(1, '#808080'); // flat
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
    } else {
        // Meat fiber bumps
        for (let i = 0; i < 30; i++) {
            ctx.strokeStyle = Math.random() > 0.5 ? '#b0b0b0' : '#505050';
            ctx.lineWidth = 1 + Math.random()*2;
            ctx.beginPath();
            ctx.moveTo(0, Math.random() * 256);
            ctx.lineTo(256, Math.random() * 256);
            ctx.stroke();
        }
    }
    
    const tex = new THREE.CanvasTexture(canvas);
    return tex;
}

// Helper: Bamboo Stick Material
function getBambooMaterial() {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    
    // Light tan bamboo base
    ctx.fillStyle = '#dbcca7';
    ctx.fillRect(0, 0, 128, 128);
    
    // Vertical bamboo wood grains
    ctx.strokeStyle = '#bfae84';
    ctx.lineWidth = 1;
    for (let i = 0; i < 15; i++) {
        ctx.beginPath();
        const x = Math.random() * 128;
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 128);
        ctx.stroke();
    }
    
    const tex = new THREE.CanvasTexture(canvas);
    return new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.8,
        metalness: 0.0
    });
}

// Helper: Cucumber Flesh side material
function getCucumberSkinMaterial() {
    return new THREE.MeshStandardMaterial({
        color: 0x071e07,
        roughness: 0.7
    });
}

// Helper: Jasmine Rice Grain Material
function getRiceMaterial() {
    return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.45,
        metalness: 0.1,
        emissive: 0xffffff,
        emissiveIntensity: 0.12 // Emulates soft subsurface scattering glow
    });
}

// ==========================================================================
// 6. FOOD PLATING CONFIGURATIONS (PLATE, LEAF, RICE, ETC)
// ==========================================================================

function buildFoodPlating() {
    // 1. Teak Wood Plate Mesh
    const plateGeom = new THREE.CylinderGeometry(1.25, 1.15, 0.08, 32);
    const plateMat = new THREE.MeshStandardMaterial({
        map: woodTexture,
        roughness: 0.4,
        metalness: 0.1
    });
    woodPlate = new THREE.Mesh(plateGeom, plateMat);
    woodPlate.position.y = -0.04;
    woodPlate.receiveShadow = true;
    woodPlate.castShadow = true;
    scene.add(woodPlate);

    // Plate rim border lip
    const rimGeom = new THREE.TorusGeometry(1.21, 0.04, 12, 48);
    const rim = new THREE.Mesh(rimGeom, plateMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = -0.01;
    rim.castShadow = true;
    scene.add(rim);

    // 2. Banana Leaf Overlay Mesh
    // Create a circular plane shape and perturb vertices to create a natural waxy leaf curve
    const leafGeom = new THREE.PlaneGeometry(2.1, 2.1, 16, 16);
    const pos = leafGeom.attributes.position;
    const vertex = new THREE.Vector3();
    
    for (let i = 0; i < pos.count; i++) {
        vertex.fromBufferAttribute(pos, i);
        // Perturb Y coord based on distance from center for a soft bowl/draped look
        const dist = Math.sqrt(vertex.x * vertex.x + vertex.y * vertex.y);
        vertex.z = -Math.sin(dist * Math.PI) * 0.045 + (Math.random() - 0.5) * 0.005; // soft wave
        pos.setXYZ(i, vertex.x, vertex.y, vertex.z);
    }
    leafGeom.computeVertexNormals();

    const leafMat = new THREE.MeshStandardMaterial({
        map: bananaLeafTexture,
        roughness: 0.35, // Semi-gloss waxy surface
        metalness: 0.05,
        side: THREE.DoubleSide
    });
    
    bananaLeaf = new THREE.Mesh(leafGeom, leafMat);
    bananaLeaf.rotation.x = -Math.PI / 2;
    bananaLeaf.position.y = 0.012;
    bananaLeaf.receiveShadow = true;
    scene.add(bananaLeaf);

    // 3. Jasmine Rice Pile (Compact and neat clumping)
    // Place rice pile on the left side of the plate (X = -0.65, Z = 0)
    buildRicePile(-0.65, 0.02, 0.0);
}

// Generates individual grains of cooked rice packed neatly in a pile
function buildRicePile(centerX, baseY, centerZ) {
    // Rice Grain Geometry (stretched sphere)
    const grainGeom = new THREE.SphereGeometry(0.015, 6, 6);
    grainGeom.scale(1, 1, 2.5); // make it long grain rice
    
    const riceMat = getRiceMaterial();
    
    const numGrains = 280;
    const pileRadius = 0.36;
    const maxPileHeight = 0.18;
    
    for (let i = 0; i < numGrains; i++) {
        // Radial distribution
        const theta = Math.random() * Math.PI * 2;
        const r = Math.pow(Math.random(), 1.5) * pileRadius; // pack tighter towards center
        const x = r * Math.cos(theta);
        const z = r * Math.sin(theta);
        
        // Height based on parabolic dome equation + noise
        const heightFactor = 1.0 - (r / pileRadius) * (r / pileRadius);
        const y = Math.max(0, maxPileHeight * heightFactor) + (Math.random() - 0.5) * 0.012;
        
        const grain = new THREE.Mesh(grainGeom, riceMat);
        grain.position.set(centerX + x, baseY + y, centerZ + z);
        
        // Random clumping rotations
        grain.rotation.set(
            Math.random() * Math.PI,
            Math.random() * Math.PI,
            Math.random() * Math.PI
        );
        
        grain.castShadow = true;
        grain.receiveShadow = true;
        riceGroup.add(grain);
    }
}

// ==========================================================================
// 7. REALTIME SKEWERS GENERATION & ARRANGEMENT
// ==========================================================================

function updateSatayPlate(animateSpawning = true) {
    // 1. Clear existing skewers
    while(skewersGroup.children.length > 0) {
        const obj = skewersGroup.children[0];
        skewersGroup.remove(obj);
    }

    // 2. Determine Stacking Positions
    // Base layout coordinates: Plate center is (0.2, 0, 0)
    const plateCenterX = 0.25;
    const plateCenterZ = 0.0;
    
    // Organize in neat stacked layers
    const layerHeight = 0.07;
    const maxSkewersPerLayer = 5;
    const totalLayers = Math.ceil(currentQty / maxSkewersPerLayer);
    
    let skewerCount = 0;
    
    for (let layer = 0; layer < totalLayers; layer++) {
        // Determine how many skewers in this layer
        const skewersInLayer = Math.min(maxSkewersPerLayer, currentQty - skewerCount);
        
        // Compute layout parameters for layer
        const zSpread = 0.5; // Z spread range
        const layerZStart = plateCenterZ - zSpread / 2;
        const zStep = skewersInLayer > 1 ? zSpread / (skewersInLayer - 1) : 0;
        
        for (let i = 0; i < skewersInLayer; i++) {
            const skewerIdx = skewerCount++;
            
            // Build Skewer Mesh Group
            const skewer = createProceduralSkewer(currentFlavor);
            
            // Determine targets
            const targetX = plateCenterX + (layer * -0.06); // Stacks leaning back-left
            const targetY = 0.045 + (layer * layerHeight);
            
            // Z spacing with slight offset per layer to avoid visual repetition
            const offsetZ = (layer % 2 === 0) ? 0.03 : -0.03;
            const targetZ = layerZStart + (i * zStep) + offsetZ;
            
            // SKEWER ROTATION: Sticks visible extending outside meat. Slight randomization angles.
            // Pointing from back-right to front-left (around Y-axis ~ 30deg angle)
            const baseRotY = Math.PI / 6.5; 
            const targetRotY = baseRotY + (Math.random() - 0.5) * 0.08; // slightly not parallel
            const targetRotX = (Math.random() - 0.5) * 0.06; // slight pitch tilt
            const targetRotZ = (Math.random() - 0.5) * 0.06; // slight roll tilt

            skewer.castShadow = true;
            skewer.receiveShadow = true;

            // Spawning Animation
            if (animateSpawning) {
                // Spawn high above and scale from 0
                skewer.position.set(targetX, targetY + 1.5, targetZ);
                skewer.rotation.set(targetRotX + Math.PI, targetRotY, targetRotZ);
                skewer.scale.set(0.001, 0.001, 0.001);
                
                skewersGroup.add(skewer);

                // Slide & Spring Drop
                gsap.to(skewer.position, {
                    x: targetX,
                    y: targetY,
                    z: targetZ,
                    duration: 0.7,
                    delay: skewerIdx * 0.04, // staggered spawn effect!
                    ease: "back.out(1.15)"
                });

                gsap.to(skewer.scale, {
                    x: 1.0,
                    y: 1.0,
                    z: 1.0,
                    duration: 0.7,
                    delay: skewerIdx * 0.04,
                    ease: "back.out(1.15)"
                });

                gsap.to(skewer.rotation, {
                    x: targetRotX,
                    y: targetRotY,
                    z: targetRotZ,
                    duration: 0.7,
                    delay: skewerIdx * 0.04,
                    ease: "power2.out"
                });
            } else {
                // Instant placement (initial page load)
                skewer.position.set(targetX, targetY, targetZ);
                skewer.rotation.set(targetRotX, targetRotY, targetRotZ);
                skewer.scale.set(1.0, 1.0, 1.0);
                skewersGroup.add(skewer);
            }
        }
    }

    // Refresh toppings meshes
    updateToppingsOnPlate();
}

// Procedural Skewer generator
function createProceduralSkewer(flavor) {
    const group = new THREE.Group();
    
    // 1. Bamboo Stick Cylinder (Thicker near handle, tapered at tip)
    const stickLength = 1.9;
    const stickGeom = new THREE.CylinderGeometry(0.008, 0.012, stickLength, 8);
    // Rotate so cylinder points along Z axis (from -Z to +Z)
    stickGeom.rotateX(Math.PI / 2);
    // Move geometry so handle is offset
    stickGeom.translate(0, 0, 0.1); 

    const stick = new THREE.Mesh(stickGeom, getBambooMaterial());
    stick.castShadow = true;
    stick.receiveShadow = true;
    group.add(stick);

    // 2. Chicken chunks (5-6 realistic irregular meat cuts)
    const numChunks = 5;
    const chunkZSpacing = 0.22;
    // Meat section occupies Z coordinates from -0.8 to 0.2
    const startZ = -0.65;
    
    for (let i = 0; i < numChunks; i++) {
        // Create uneven handmade geometry
        const chunkGeom = createChickenChunkGeometry();
        const chunkMat = chickenMaterials[flavor];
        
        const chunkMesh = new THREE.Mesh(chunkGeom, chunkMat);
        
        // Z placement along skewer + slight random noise
        chunkMesh.position.z = startZ + (i * chunkZSpacing) + (Math.random() - 0.5) * 0.03;
        chunkMesh.position.x = (Math.random() - 0.5) * 0.02;
        chunkMesh.position.y = (Math.random() - 0.5) * 0.02;

        // Random rotation to make chunks look uniquely skewered
        chunkMesh.rotation.z = Math.random() * Math.PI * 2;
        chunkMesh.rotation.y = (Math.random() - 0.5) * 0.3;
        chunkMesh.rotation.x = (Math.random() - 0.5) * 0.3;

        // Asymmetrical shapes
        const sx = 0.9 + Math.random() * 0.25;
        const sy = 0.85 + Math.random() * 0.25;
        const sz = 0.8 + Math.random() * 0.3;
        chunkMesh.scale.set(sx, sy, sz);

        chunkMesh.castShadow = true;
        chunkMesh.receiveShadow = true;
        group.add(chunkMesh);
    }

    return group;
}

// Generate organic meat cuts (NOT fuzzy geometry, blobs, or noodles)
function createChickenChunkGeometry() {
    // Start with rectangular block
    const geom = new THREE.BoxGeometry(0.24, 0.2, 0.24, 3, 3, 3);
    const pos = geom.attributes.position;
    const vertex = new THREE.Vector3();
    
    // Perturb vertices manually along coordinates
    for (let i = 0; i < pos.count; i++) {
        vertex.fromBufferAttribute(pos, i);
        
        // Apply sine wave perturbation for irregular fiber cuts
        const offsetVal = 0.035;
        const noiseX = Math.sin(vertex.y * 15) * Math.cos(vertex.z * 15) * offsetVal + (Math.random() - 0.5) * 0.01;
        const noiseY = Math.cos(vertex.x * 15) * Math.sin(vertex.z * 15) * offsetVal + (Math.random() - 0.5) * 0.01;
        const noiseZ = Math.sin(vertex.x * 15) * Math.cos(vertex.y * 15) * offsetVal + (Math.random() - 0.5) * 0.01;

        // Apply deformation to make it asymmetrical
        vertex.x += noiseX;
        vertex.y += noiseY;
        vertex.z += noiseZ;
        
        pos.setXYZ(i, vertex.x, vertex.y, vertex.z);
    }
    
    geom.computeVertexNormals();
    return geom;
}

// ==========================================================================
// 8. TOPPING MESHS GENERATION & SCATTER
// ==========================================================================

function updateToppingsOnPlate() {
    // 1. Clear existing toppings group
    while(toppingsGroup.children.length > 0) {
        const obj = toppingsGroup.children[0];
        toppingsGroup.remove(obj);
    }

    // 2. Generate toppings depending on user inputs
    
    // TOPPING: Acar Timun (Cucumber slices on the plate side)
    if (selectedToppings.includes('timun')) {
        // Cucumber slices geometry (flat cylinders)
        const sliceGeom = new THREE.CylinderGeometry(0.16, 0.16, 0.035, 16);
        const sliceMatSkin = getCucumberSkinMaterial();
        const sliceMatFace = new THREE.MeshStandardMaterial({
            map: cucumberTexture,
            roughness: 0.4
        });
        
        const materials = [sliceMatSkin, sliceMatFace, sliceMatFace]; // rim, top, bottom

        // Place 3 cucumber slices stacked on the bottom-right side of the plate (X = 0.5, Z = 0.7)
        const coords = [
            { x: 0.5, y: 0.02, z: 0.65, rotY: 0.2, tiltX: 0.0 },
            { x: 0.68, y: 0.02, z: 0.52, rotY: -0.5, tiltX: 0.05 },
            { x: 0.58, y: 0.055, z: 0.58, rotY: 0.8, tiltX: -0.05 }
        ];

        coords.forEach(pos => {
            const cucumber = new THREE.Mesh(sliceGeom, materials);
            cucumber.position.set(pos.x, pos.y, pos.z);
            cucumber.rotation.set(pos.tiltX, pos.rotY, Math.PI/2); // lie flat, rotated Y
            cucumber.castShadow = true;
            cucumber.receiveShadow = true;
            toppingsGroup.add(cucumber);
        });
    }

    // TOPPING: Lontong Slices (Premium rice cylinders wrapped in banana leaf)
    if (selectedToppings.includes('lontong')) {
        // Lontong slices: light green rim (leaf), white interior (compact rice)
        const lontongGeom = new THREE.CylinderGeometry(0.18, 0.18, 0.06, 18);
        
        const leafRimMat = new THREE.MeshStandardMaterial({
            color: 0x3d702d, // banana leaf green color
            roughness: 0.5
        });
        const lontongRiceMat = new THREE.MeshStandardMaterial({
            color: 0xf5f5eb, // compact dense cooked rice
            roughness: 0.6
        });
        
        const materials = [leafRimMat, lontongRiceMat, lontongRiceMat];

        // Place 3 lontong pieces on the bottom-left side, in front of the white rice pile
        const lontongCoords = [
            { x: -0.36, y: 0.03, z: 0.62, rotY: 0.3 },
            { x: -0.55, y: 0.03, z: 0.52, rotY: -0.6 },
            { x: -0.45, y: 0.07, z: 0.58, rotY: 0.9 }
        ];

        lontongCoords.forEach(pos => {
            const lontong = new THREE.Mesh(lontongGeom, materials);
            lontong.position.set(pos.x, pos.y, pos.z);
            lontong.rotation.set(0, pos.rotY, Math.PI/2);
            lontong.castShadow = true;
            lontong.receiveShadow = true;
            toppingsGroup.add(lontong);
        });
    }

    // TOPPING: Bawang Goreng (Crispy shallot flakes sprinkled on satay)
    if (selectedToppings.includes('bawang')) {
        // Create tiny curled brown shallot flakes
        const shallotGeom = new THREE.PlaneGeometry(0.03, 0.015);
        const shallotMat = new THREE.MeshStandardMaterial({
            color: 0xa0522d, // sienna roasted brown
            roughness: 0.5,
            side: THREE.DoubleSide
        });

        // Sprinkle 45 shallot flakes on top of skewers
        // Distribute them in the region of the skewers: X: 0.15 to 0.45, Z: -0.3 to 0.3, Y: ~0.15
        for (let i = 0; i < 45; i++) {
            const shallot = new THREE.Mesh(shallotGeom, shallotMat);
            
            // Random position over the skewers heap
            const sx = 0.25 + (Math.random() - 0.5) * 0.3;
            const sz = (Math.random() - 0.5) * 0.55;
            
            // Height: matches stack height of currently selected skewers
            const maxLayer = Math.ceil(currentQty / 5);
            const sy = 0.065 + (Math.random() * maxLayer * 0.06);

            shallot.position.set(sx, sy, sz);
            shallot.rotation.set(
                Math.random() * Math.PI,
                Math.random() * Math.PI,
                Math.random() * Math.PI
            );

            shallot.castShadow = true;
            toppingsGroup.add(shallot);
        }
    }

    // TOPPING: Irisan Cabe Rawit (Chili rawit slices sprinkled)
    if (selectedToppings.includes('cabe')) {
        // Torus geometry acts as chili rings
        const chiliGeom = new THREE.TorusGeometry(0.035, 0.012, 6, 12);
        const chiliMat = new THREE.MeshStandardMaterial({
            color: 0xd61c1c, // vibrant spicy chili red
            roughness: 0.4
        });

        // Sprinkle 18 chili rings
        for (let i = 0; i < 18; i++) {
            const chili = new THREE.Mesh(chiliGeom, chiliMat);
            
            // Random position over plate and skewers
            const cx = 0.22 + (Math.random() - 0.5) * 0.35;
            const cz = (Math.random() - 0.5) * 0.6;
            
            const maxLayer = Math.ceil(currentQty / 5);
            const cy = 0.07 + (Math.random() * maxLayer * 0.05);

            chili.position.set(cx, cy, cz);
            chili.rotation.set(
                Math.random() * Math.PI,
                Math.random() * Math.PI,
                Math.random() * Math.PI
            );

            chili.castShadow = true;
            toppingsGroup.add(chili);
        }
    }
}

// ==========================================================================
// 9. PARTICLE & AMBIENT ANIMATION SYSTEMS
// ==========================================================================

// Setup floating rising smoke particles
function initSmokeParticles() {
    // Generate simple smoke geometry (small billboard plane)
    const smokeGeom = new THREE.PlaneGeometry(0.24, 0.24);
    
    // Create smoke sprite texture (translucent gradient circle)
    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.2)');
    grad.addColorStop(0.3, 'rgba(230, 200, 180, 0.08)'); // warm amber smoke tint
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(32, 32, 30, 0, Math.PI*2);
    ctx.fill();
    
    const smokeTexture = new THREE.CanvasTexture(canvas);
    const smokeMat = new THREE.MeshBasicMaterial({
        map: smokeTexture,
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending
    });

    const maxSmoke = 45;
    for (let i = 0; i < maxSmoke; i++) {
        const particle = new THREE.Mesh(smokeGeom, smokeMat);
        resetSmokeParticle(particle);
        // Pre-randomize heights so they don't spawn all at bottom on load
        particle.position.y = Math.random() * 1.5;
        
        scene.add(particle);
        smokeParticles.push(particle);
    }
}

function resetSmokeParticle(particle) {
    // Spawn in satay grilling zone (X: 0 to 0.4, Z: -0.3 to 0.3, Y: 0.05)
    particle.position.x = 0.2 + (Math.random() - 0.5) * 0.45;
    particle.position.y = 0.05;
    particle.position.z = (Math.random() - 0.5) * 0.6;
    
    particle.scale.set(1, 1, 1).multiplyScalar(0.7 + Math.random() * 0.8);
    
    // Random drift velocities
    particle.userData = {
        vx: (Math.random() - 0.5) * 0.003,
        vy: 0.006 + Math.random() * 0.008, // vertical rise speed
        vz: (Math.random() - 0.5) * 0.003,
        rotSpeed: (Math.random() - 0.5) * 0.015,
        maxLife: 2.0 + Math.random() * 1.5,
        life: 0.0
    };
    
    particle.material.opacity = 0;
}

// Setup background glowing embers
function initEmberParticles() {
    // Embers: small glowing dots
    const numEmbers = 60;
    const emberGeom = new THREE.SphereGeometry(0.007, 4, 4);
    
    const emberMat = new THREE.MeshBasicMaterial({
        color: 0xff6a00, // hot orange
        transparent: true,
        blending: THREE.AdditiveBlending
    });

    for(let i=0; i<numEmbers; i++) {
        const ember = new THREE.Mesh(emberGeom, emberMat);
        resetEmberParticle(ember);
        ember.position.y = Math.random() * 2.0;
        
        scene.add(ember);
        emberParticles.push(ember);
    }
}

function resetEmberParticle(ember) {
    // Spawn widely across plate and background
    ember.position.x = (Math.random() - 0.5) * 2.5;
    ember.position.z = (Math.random() - 0.5) * 2.5;
    ember.position.y = 0.0;

    ember.userData = {
        vx: (Math.random() - 0.5) * 0.008,
        vy: 0.009 + Math.random() * 0.015,
        vz: (Math.random() - 0.5) * 0.008,
        wobbleSpeed: 0.05 + Math.random()*0.1,
        life: 0.0,
        maxLife: 3.0 + Math.random()*2.0
    };
}

// ==========================================================================
// 10. ACTIVE POURING / SPRINKLING EFFECT ENGINES
// ==========================================================================

// Sauce Pouring Visual (Sate Manis peanut sauce pouring onto skewers)
function triggerSaucePourAnimation() {
    // Spawn 70 drop particles falling onto satay
    const numDrops = 75;
    const dropGeom = new THREE.SphereGeometry(0.014, 5, 5);
    const dropMat = new THREE.MeshStandardMaterial({
        color: 0x41200b, // Soy peanut brown
        roughness: 0.1,  // Glossy liquid highlight
        metalness: 0.0
    });

    for(let i=0; i<numDrops; i++) {
        const drop = new THREE.Mesh(dropGeom, dropMat);
        
        // Spawn high above satay region, staggered heights
        drop.position.x = 0.22 + (Math.random() - 0.5) * 0.3;
        drop.position.y = 1.3 + Math.random() * 0.6;
        drop.position.z = (Math.random() - 0.5) * 0.5;

        // falling velocity
        drop.userData = {
            vy: -0.04 - Math.random() * 0.03,
            targetY: 0.05 + Math.random()*0.18, // splash target
            type: 'sauce'
        };

        scene.add(drop);
        effectParticles.push(drop);
    }
}

// Chili Powder Sprinkle Visual (Sate Pedas chili dust rain)
function triggerChiliSprinkleAnimation() {
    const numChili = 110;
    const flakeGeom = new THREE.PlaneGeometry(0.01, 0.006);
    const flakeMat = new THREE.MeshBasicMaterial({
        color: 0xcc2900, // spicy chili red
        side: THREE.DoubleSide
    });

    for(let i=0; i<numChili; i++) {
        const flake = new THREE.Mesh(flakeGeom, flakeMat);
        
        flake.position.x = 0.22 + (Math.random() - 0.5) * 0.35;
        flake.position.y = 1.2 + Math.random() * 0.5;
        flake.position.z = (Math.random() - 0.5) * 0.55;

        flake.rotation.set(
            Math.random()*Math.PI,
            Math.random()*Math.PI,
            Math.random()*Math.PI
        );

        flake.userData = {
            vy: -0.02 - Math.random() * 0.02, // slower flutter fall
            vx: (Math.random() - 0.5) * 0.005,
            vz: (Math.random() - 0.5) * 0.005,
            targetY: 0.05 + Math.random()*0.18,
            type: 'chili'
        };

        scene.add(flake);
        effectParticles.push(flake);
    }
}

// Sparkly visual effect when "Bakar Sekarang" (Checkout) is clicked
function triggerEmberCheckoutFX() {
    // Blast 80 bright golden sparks rising high
    const sparks = 80;
    const sparkGeom = new THREE.SphereGeometry(0.012, 4, 4);
    const sparkMat = new THREE.MeshBasicMaterial({
        color: 0xffaa00,
        transparent: true,
        blending: THREE.AdditiveBlending
    });

    for(let i=0; i<sparks; i++) {
        const spark = new THREE.Mesh(sparkGeom, sparkMat);
        spark.position.set(0.0, 0.05, 0.0); // from center of plate

        spark.userData = {
            vx: (Math.random() - 0.5) * 0.06,
            vy: 0.03 + Math.random() * 0.06,
            vz: (Math.random() - 0.5) * 0.06,
            life: 0.0,
            maxLife: 1.5 + Math.random()*1.0,
            type: 'checkout'
        };

        scene.add(spark);
        effectParticles.push(spark);
    }
}

// ==========================================================================
// 11. SCENE ANIMATOR LOOP
// ==========================================================================

function animate() {
    requestAnimationFrame(animate);

    // 1. Update Camera Orbit
    controls.update();

    // 2. Animate Smoke (Rise, fade out, loop reset)
    if (isSmokeActive) {
        smokeParticles.forEach(p => {
            const ud = p.userData;
            p.position.x += ud.vx;
            p.position.y += ud.vy;
            p.position.z += ud.vz;
            p.rotation.z += ud.rotSpeed;
            
            // Age particle
            ud.life += 0.016; // roughly 60fps frame delta
            
            // Interpolate opacity (fade in then fade out)
            const lifeRatio = ud.life / ud.maxLife;
            if (lifeRatio < 0.25) {
                p.material.opacity = (lifeRatio / 0.25) * 0.25; // max 0.25 opacity
            } else {
                p.material.opacity = Math.max(0, 0.25 * (1.0 - (lifeRatio - 0.25) / 0.75));
            }
            
            // Expand smoke as it rises
            p.scale.addScalar(0.005);
            
            if (ud.life >= ud.maxLife) {
                resetSmokeParticle(p);
            }
        });
    } else {
        // Fade out active smoke immediately
        smokeParticles.forEach(p => {
            p.material.opacity = Math.max(0, p.material.opacity - 0.01);
        });
    }

    // 3. Animate Background Embers
    emberParticles.forEach(e => {
        const ud = e.userData;
        e.position.y += ud.vy;
        e.position.x += ud.vx + Math.sin(e.position.y * 3 + ud.wobbleSpeed) * 0.005;
        e.position.z += ud.vz;

        ud.life += 0.016;
        const lifeRatio = ud.life / ud.maxLife;
        
        // Flicker intensity
        e.material.opacity = Math.max(0, 0.8 * (1.0 - lifeRatio) * (0.6 + Math.sin(Date.now() * 0.01) * 0.4));
        
        if (ud.life >= ud.maxLife || e.position.y > 2.5) {
            resetEmberParticle(e);
        }
    });

    // 4. Update Sauce / Chili / Checkout dynamic elements
    for (let i = effectParticles.length - 1; i >= 0; i--) {
        const p = effectParticles[i];
        const ud = p.userData;

        if (ud.type === 'sauce' || ud.type === 'chili') {
            p.position.y += ud.vy;
            if (ud.type === 'chili') {
                p.position.x += ud.vx;
                p.position.z += ud.vz;
                p.rotation.x += 0.05;
                p.rotation.y += 0.03;
            }

            // check impact
            if (p.position.y <= ud.targetY) {
                scene.remove(p);
                effectParticles.splice(i, 1);
            }
        } 
        else if (ud.type === 'checkout') {
            // rise and fade
            p.position.x += ud.vx;
            p.position.y += ud.vy;
            p.position.z += ud.vz;
            
            // gravity drag down slightly
            ud.vy -= 0.001;

            ud.life += 0.016;
            const ratio = ud.life / ud.maxLife;
            p.material.opacity = Math.max(0, 1.0 - ratio);

            if (ud.life >= ud.maxLife) {
                scene.remove(p);
                effectParticles.splice(i, 1);
            }
        }
    }

    // 5. Soft idle float of Plate (micro-animation)
    const time = Date.now() * 0.001;
    woodPlate.position.y = -0.04 + Math.sin(time * 0.8) * 0.004;
    bananaLeaf.position.y = 0.012 + Math.sin(time * 0.8) * 0.004;
    skewersGroup.position.y = Math.sin(time * 0.8) * 0.004;
    toppingsGroup.position.y = Math.sin(time * 0.8) * 0.004;
    riceGroup.position.y = Math.sin(time * 0.8) * 0.004;

    // 6. Draw WebGL Scene
    renderer.render(scene, camera);
}
