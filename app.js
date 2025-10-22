// Scene setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.getElementById('canvas-container').appendChild(renderer.domElement);

camera.position.z = 15;

// Load party background image with proper scaling
const partyTextureLoader = new THREE.TextureLoader();
const partyTexture = partyTextureLoader.load('party.png', function(texture) {
    // Set texture to cover (scale, not squish)
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
});

// Create background plane that scales properly
const bgGeometry = new THREE.PlaneGeometry(1, 1);
const bgMaterial = new THREE.MeshBasicMaterial({
    map: partyTexture,
    depthWrite: false
});
const bgPlane = new THREE.Mesh(bgGeometry, bgMaterial);
bgPlane.position.z = -30;
bgPlane.renderOrder = -2;
scene.add(bgPlane);

// Function to scale background to cover full screen
function updateBackgroundScale() {
    const aspectRatio = window.innerWidth / window.innerHeight;

    // Calculate camera height at background plane distance
    const vFOV = THREE.MathUtils.degToRad(camera.fov);
    const distance = Math.abs(bgPlane.position.z - camera.position.z);
    const height = 2 * Math.tan(vFOV / 2) * distance;
    const width = height * aspectRatio;

    // Scale background to cover full screen (vertical crop on mobile)
    bgPlane.scale.set(width, height, 1);
}
updateBackgroundScale();

// Create rainbow background plane (hidden by default)
const rainbowGeometry = new THREE.PlaneGeometry(50, 50);
const rainbowMaterial = new THREE.ShaderMaterial({
    uniforms: {
        time: { value: 0 },
        baseColor: { value: new THREE.Color(1.0, 0.5, 0.8) } // Start with pink
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        uniform float time;
        uniform vec3 baseColor;
        varying vec2 vUv;

        vec3 rainbow(float t) {
            t = fract(t);
            float r = abs(t * 6.0 - 3.0) - 1.0;
            float g = 2.0 - abs(t * 6.0 - 2.0);
            float b = 2.0 - abs(t * 6.0 - 4.0);
            return clamp(vec3(r, g, b), 0.0, 1.0);
        }

        void main() {
            vec2 uv = vUv;
            float t = uv.x * 0.5 + uv.y * 0.5 + time * 4.0; // 40x faster (10 * 2 * 2)
            vec3 rainbowColor = rainbow(t);
            vec3 color = mix(baseColor, rainbowColor, 0.7); // Blend with base color
            gl_FragColor = vec4(color, 1.0);
        }
    `,
    transparent: false,
    depthWrite: false
});

const rainbowBackground = new THREE.Mesh(rainbowGeometry, rainbowMaterial);
rainbowBackground.position.z = -20; // Behind constellation
rainbowBackground.visible = false;
rainbowBackground.renderOrder = -1; // Render first
scene.add(rainbowBackground);

// Create party room group (flat plane, not 3D sphere)
const partyRoom = new THREE.Group();
scene.add(partyRoom);

// Store star objects for raycasting
const stars = [];
const starMeshes = [];

// Birthday messages for each person
const messages = {
    tina: [
        "Happy Birthday, Mil — now drink your Kaffee and don't argue, ja?",
        "Prost! Another year older, another cup stronger.",
        "Your Dil demands: enjoy cake and espresso, Mil.",
        "Geburtstag = reason for double latte, don't fight me.",
        "Mil, you're older, but at least you still brew coffee properly.",
        "This year, may your Mil-Dil coffee pact remain unbroken.",
        "Direct order: celebrate, then refill my mug.",
        "From Russia with love… and cappuccino.",
        "Your Dil to you, Mil: skip the vodka, pour the latte.",
        "Alles Gute — but first, Mil, who makes the coffee?"
    ],
    sam: [
        "Happy birthday, Mom — I'd pitch your life as a documentary, but the producers said, \"Too much napping in the third act.\"",
        "Consider this note a magic trick: poof, your age increased, but your wine tolerance didn't.",
        "Happy birthday — I fiddled with my deck of cards, my camera rig, and now this message, all just to annoy you.",
        "If The New Yorker had cartoons about you, the caption would read: \"One sip of Merlot later…\"",
        "Happy birthday — I'll direct a feature called The Woman Who Couldn't Stay Awake Through Her Son's Movies.",
        "Here's to you: the only critic who can review my documentaries without seeing the ending.",
        "Happy birthday, Mom — abracadabra! Now you're old and still asleep by scene two.",
        "I fiddled with some wires and accidentally made a birthday gift… it looks suspiciously like tangled earbuds.",
        "In your honor, I'll screen a film tonight — you can provide the snoring soundtrack.",
        "Happy birthday — you raised a magician-documentarian hybrid, which is either your proudest achievement or your greatest regret."
    ],
    eliot: [
        "You're just great, the best, fantastic — and I made you tacos.",
        "Happy birthday! I'll cook, you wash, like always.",
        "Cake with hot sauce? Just kidding (or not).",
        "Vernors toast to the best wife ever!",
        "Fantastic day to remind you I'm dishwasher-in-chief.",
        "You're the best seasoning in this house.",
        "Hot sauce for me, cake for you — fair trade.",
        "Happy birthday — now please hand me the sponge.",
        "Your year ahead? Just great. Like nachos with extra cheese.",
        "Fantastic birthdays pair well with Vernors fizz."
    ],
    maya: [
        "Happy birfday, Nana — now give me ice cream or I'm telling the unicorn on you.",
        "Rainbows say \"yay Nana!\" and I say \"where's the cake, duh.\"",
        "Happy birthday — but seriously, Nana, can we play now?",
        "Unicorns told me you're old, but I told them \"my Nana is sparkly forever.\"",
        "Nana, it's your birthday, so I'll share my sprinkles… maybe.",
        "Happy birthday! Rainbow magic power: Nana gets ALL the hugs (but not my toys).",
        "You get one wish, Nana — and it better be playing with me.",
        "Nana, happy birthday — you're almost as cool as a unicorn eating ice cream.",
        "I love you, Nana, but you still can't run as fast as me (haha).",
        "Happy birthday — rainbows explode, ice cream melts, and I win the game."
    ],
    erin: [
        "Happy birthday, Mom — I lit a candle for your solar return and also for the revolution.",
        "The moon in Capricorn says eat cake; the dialectic says seize it from the bakery.",
        "Namaste, Mom — may your year ahead be as flexible as our yoga mats in airports.",
        "Happy birthday from London — where even the tea bags are secretly Marxist.",
        "Crystals charged, horoscope checked: it's official, you're still my favorite comrade to travel with.",
        "Mom, you're basically my guru, except when we're lost on holiday trains.",
        "Happy birthday — your chakras are aligned, your passport is ready, and the struggle continues.",
        "In yoga we say \"inhale peace, exhale capitalism\"… and also, happy birthday!",
        "The stars predict: another year of trips together, laughs, and maybe a protest march or two.",
        "Happy birthday, Mom — let's book a flight, pack the crystals, and overthrow oppression between yoga classes."
    ],
    leo: [
        "Hi! Ball! Happy!",
        "Apple… birthday? Ball!",
        "Hi Nana hi Nana hi Nana!",
        "Ball ball ball — cake?",
        "Apple smush yay!",
        "Hi! Clap! Birthday!",
        "Ball roll, Nana old!",
        "Apple bitey yum yum!",
        "Hi hi hi hi hi!",
        "Birthday ball apple hi!"
    ],
    bambam: [
        "Existence is fleeting, but puddles on the floor are eternal.",
        "Happy birthday — I will not eat unless you command it.",
        "The pee is temporary, your love is infinite.",
        "Cake? No, only kibble served by you.",
        "I ponder the void, then pee in the corner.",
        "Happy birthday, but remember: I am hungry only for you.",
        "Philosophy: debra = food = god.",
        "Toilet trained? No. Wise? Yes.",
        "Every year older, another floor puddle wiser.",
        "Happy birthday — I remain stubborn, loyal, and smelly."
    ],
    bb: [
        "Happy birthday — give treats, avoid scratches.",
        "I jumped on your cake, but happy day anyway.",
        "Naughty? Yes. But cute. Now snack?",
        "Happy birthday — your lap is my throne today.",
        "I pushed the candle off the table. Fun!",
        "Treat bag rustle = my gift to you.",
        "Happy birthday — now move so I can nap.",
        "I hid your card under the couch. Surprise.",
        "More years = more scratches. Congrats.",
        "Meow meow birthday treat?"
    ],
    gus: [
        "Happy birthday! I passed training (I ate proof).",
        "Bark bark — I am \"certified,\" whatever that means.",
        "Debbie, I peed… but also, I love you.",
        "Happy day! Certificate gone, love remains.",
        "Bark bark! Sit! Roll? Nope. Cake now.",
        "Officially trained! (Not really, but you believe me.)",
        "Happy birthday — I peed on the wrapping paper.",
        "I'm sweet and dumb and you love me.",
        "Bark bark! Cake time?",
        "Happy birthday! Woof, I tried."
    ],
    jack: [
        "Happy birthday! But… where's Eliot?",
        "Bark bark — peanut butter, please.",
        "Eliot is my hero, but you too, sometimes.",
        "Happy birthday, peanut butter provider.",
        "Bark! More bark! Cake?",
        "Eliot cooked, right? Then I'm happy.",
        "Peanut butter on cake — genius!",
        "Happy day, but Eliot gets first hug.",
        "Woof woof — another year, more treats.",
        "Where's Eliot? Oh, and happy birthday."
    ],
    larry: [
        "Another year, Debbie, shot in grainy black-and-white.",
        "Happy birthday — the books are balanced, unlike our family.",
        "Chicago sends smoke and sarcasm with love.",
        "Your age is classified, femme fatale.",
        "Noir script: you walk in, cake explodes, I sip coffee.",
        "Another candle, another deduction.",
        "Happy birthday — still not driving.",
        "Your birthday reminds me of a tax audit: inevitable.",
        "Shadows grow longer, but you still sparkle.",
        "Debbie, in the movie of your life, you're the lead."
    ],
    monkey: [
        "Banana! smooch",
        "Happy birthday! Banana kiss.",
        "Nana want banana? kiss kiss",
        "Banana cake? Yes please!",
        "Happy birthday monkey noises banana.",
        "Banana gift: me! Mwah.",
        "Love you, banana lips!",
        "Happy day! Banana hug.",
        "More bananas, more kisses.",
        "Banana, birthday, mwah!"
    ],
    sin: [
        "Happy birthday — I'm not hiding, I'm just strategically invisible by the window.",
        "Big-boned, not overweight, wishing you a big-hearted birthday.",
        "Happy birthday from your window guardian (yes, I've been here the whole time).",
        "Today, I honor you by… lying exactly where the sunbeam hits.",
        "Don't look for me, just celebrate — I'll emerge when cake appears.",
        "Happy birthday! My bones are big, but so is my love.",
        "Another year older, still not as mysterious as my hiding spots.",
        "Happy birthday — you shine brighter than the window light I nap in.",
        "I'd get up and celebrate, but this spot is so comfortable.",
        "From my secret lair by the window: happiest birthday to you!"
    ]
};

// Load all 15 textures (15 because Leo and Maya each have 2 images)
const specialTextureLoader = new THREE.TextureLoader();
const imageData = [
    { file: 'tina.png', person: 'tina' },
    { file: 'sam.png', person: 'sam' },
    { file: 'eliot.png', person: 'eliot' },
    { file: 'maya_1.png', person: 'maya' },
    { file: 'maya_2.png', person: 'maya' },
    { file: 'erin.png', person: 'erin' },
    { file: 'leo_1.png', person: 'leo' },
    { file: 'leo_2.png', person: 'leo' },
    { file: 'bambam.png', person: 'bambam' },
    { file: 'bb.png', person: 'bb' },
    { file: 'gus.png', person: 'gus' },
    { file: 'jack.png', person: 'jack' },
    { file: 'larry.png', person: 'larry' },
    { file: 'monkey.png', person: 'monkey' },
    { file: 'sin.png', person: 'sin' }
];

const imageTextures = imageData.map(data => ({
    texture: specialTextureLoader.load(data.file),
    person: data.person
}));

// Create party guests - one for each person, wandering around
imageData.forEach((data, index) => {
    const selectedImage = imageTextures[index];

    // Random position in the party room (spread across screen)
    const x = (Math.random() - 0.5) * 20;
    const y = (Math.random() - 0.5) * 10;
    const z = 0; // Flat on the screen plane

    // Create person image
    const size = 2; // Half the size (was 4, now 2)
    const geometry = new THREE.PlaneGeometry(size, size);
    const material = new THREE.MeshBasicMaterial({
        map: selectedImage.texture,
        transparent: true,
        opacity: 0.9
    });
    const person = new THREE.Mesh(geometry, material);
    person.position.set(x, y, z);

    // Wandering behavior data
    person.userData = {
        isSpecial: true,
        starData: { id: index, name: selectedImage.person },
        originalScale: 1,
        glowPulse: Math.random() * Math.PI * 2,
        isExpanded: false,
        headImage: null,
        baseOpacity: 0.9,
        imageTexture: selectedImage.texture,
        person: selectedImage.person,
        // Behavior properties
        wanderDirection: Math.random() * Math.PI * 2,
        behaviorChangeTimer: 600, // Change behavior every 10 seconds (60fps * 10)
        currentBehavior: 'walk', // walk, shake, jump
        behaviorTimer: 0,
        walkSpeed: 0.02 + Math.random() * 0.04, // Random walk speed
        shakeIntensity: 0,
        jumpPhase: 0,
        originalY: y
    };

    partyRoom.add(person);
    stars.push(person);
    starMeshes.push(person);
});

// No background images - just the 15 party guests wandering around

// Raycaster for click detection
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

// Mouse/touch interaction
let isMouseDown = false;
let isDragging = false;
let previousMousePosition = { x: 0, y: 0 };
let currentlyExpanded = null;
let hasInteracted = false;

// Handle click/tap
function onPointerDown(event) {
    event.preventDefault();

    isMouseDown = true;
    const rect = renderer.domElement.getBoundingClientRect();
    const clientX = event.touches ? event.touches[0].clientX : event.clientX;
    const clientY = event.touches ? event.touches[0].clientY : event.clientY;

    previousMousePosition = {
        x: clientX,
        y: clientY
    };
}

function onPointerMove(event) {
    if (!isMouseDown) return; // Only move if mouse/finger is down
    if (currentlyExpanded) return; // Don't allow dragging when a star is expanded

    event.preventDefault();

    const clientX = event.touches ? event.touches[0].clientX : event.clientX;
    const clientY = event.touches ? event.touches[0].clientY : event.clientY;

    const deltaMove = {
        x: clientX - previousMousePosition.x,
        y: clientY - previousMousePosition.y
    };

    if (Math.abs(deltaMove.x) > 2 || Math.abs(deltaMove.y) > 2) {
        isDragging = true;

        // Hide instructions on first interaction
        if (!hasInteracted) {
            hasInteracted = true;
            const instructions = document.getElementById('instructions');
            if (instructions) {
                instructions.classList.add('hidden');
            }
        }

        constellation.rotation.y += deltaMove.x * 0.01;
        constellation.rotation.x += deltaMove.y * 0.01;
    }

    previousMousePosition = {
        x: clientX,
        y: clientY
    };
}

function onPointerUp(event) {
    if (!isDragging) {
        handleClick(event);
    }
    isMouseDown = false;
    isDragging = false;
}

function handleClick(event) {
    event.preventDefault();

    // Hide instructions on first click
    if (!hasInteracted) {
        hasInteracted = true;
        const instructions = document.getElementById('instructions');
        if (instructions) {
            instructions.classList.add('hidden');
        }
    }

    // If there's already an expanded star, just toggle it
    if (currentlyExpanded) {
        toggleStar(currentlyExpanded);
        return;
    }

    const rect = renderer.domElement.getBoundingClientRect();
    const clientX = event.changedTouches ? event.changedTouches[0].clientX : event.clientX;
    const clientY = event.changedTouches ? event.changedTouches[0].clientY : event.clientY;

    mouse.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(starMeshes, false);


    if (intersects.length > 0) {
        const clickedStar = intersects[0].object;
        if (clickedStar.userData.isSpecial) {
            toggleStar(clickedStar);
        }
    }
}

// Toggle star between normal and expanded state
function toggleStar(star) {
    if (star.userData.isExpanded) {
        // Collapse back to star
        collapseStar(star);
    } else {
        // Collapse any currently expanded star first
        if (currentlyExpanded && currentlyExpanded !== star) {
            collapseStar(currentlyExpanded);
        }
        // Expand to head
        expandStar(star);
    }
}

function expandStar(star) {
    star.userData.isExpanded = true;
    currentlyExpanded = star;

    // Create floating head with the star's image
    if (!star.userData.headImage) {
        const headGroup = new THREE.Group();

        // Use the texture that was assigned to this star
        const starTexture = star.userData.imageTexture;

        // Face plane with image - sized to fill vertical height
        // Calculate size based on camera view
        const vFOV = THREE.MathUtils.degToRad(camera.fov);
        const height = 2 * Math.tan(vFOV / 2) * Math.abs(camera.position.z);
        const width = height * (camera.aspect);

        const faceGeometry = new THREE.PlaneGeometry(height * 0.9, height * 0.9); // 90% of screen height
        const faceMaterial = new THREE.MeshBasicMaterial({
            map: starTexture,
            transparent: true,
            side: THREE.DoubleSide,
            color: 0xffffff
        });
        const face = new THREE.Mesh(faceGeometry, faceMaterial);

        // Make the face look at the camera
        face.lookAt(camera.position);

        headGroup.add(face);

        // Animated mouth overlay (simple black circle that scales)
        const mouthGeometry = new THREE.CircleGeometry(0.2, 16);
        const mouthMaterial = new THREE.MeshBasicMaterial({
            color: 0x000000,
            transparent: true,
            opacity: 0.8
        });
        const mouth = new THREE.Mesh(mouthGeometry, mouthMaterial);
        mouth.position.set(0, -0.8, 0.01);
        mouth.userData.isMouth = true;
        mouth.userData.mouthPhase = 0;
        headGroup.add(mouth);

        star.userData.headImage = headGroup;
        star.userData.headImage.scale.set(0, 0, 1);
        star.add(headGroup);
    } else {
    }

    // Fade out all other stars
    fadeOutOtherStars(star);

    // Show rainbow background with random color
    const randomColor = new THREE.Color(
        Math.random() * 0.5 + 0.5, // R: 0.5-1.0
        Math.random() * 0.5 + 0.5, // G: 0.5-1.0
        Math.random() * 0.5 + 0.5  // B: 0.5-1.0
    );
    rainbowMaterial.uniforms.baseColor.value = randomColor;
    bgPlane.visible = false; // Hide party background
    rainbowBackground.visible = true;

    // Store original position and rotation
    star.userData.originalPosition = star.position.clone();
    star.userData.originalRotation = {
        x: star.rotation.x,
        y: star.rotation.y,
        z: star.rotation.z
    };
    star.userData.originalParent = star.parent;

    // Animate expansion and move to center
    animateExpansion(star);

    // Show horoscope
    showHoroscope(star);
}

function collapseStar(star) {
    star.userData.isExpanded = false;
    currentlyExpanded = null;

    // Hide rainbow background and restore party background
    rainbowBackground.visible = false;
    bgPlane.visible = true;

    // Animate collapse
    animateCollapse(star);

    // Fade stars back in
    fadeInAllStars();

    // Hide horoscope
    hideHoroscope();
}

function animateExpansion(star) {
    const head = star.userData.headImage;
    const startScale = 0;
    const endScale = 1; // Full size (already sized to screen)
    const duration = 800;
    const startTime = Date.now();

    // Convert star's world position to local position for centering
    const worldPos = new THREE.Vector3();
    star.getWorldPosition(worldPos);

    // Store start position and rotation
    const startPos = worldPos.clone();
    const endPos = new THREE.Vector3(0, 2, 0); // Center, slightly above middle

    const startRotation = {
        x: star.rotation.x,
        y: star.rotation.y,
        z: star.rotation.z
    };

    function animate() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = easeOutBack(progress);

        // Scale the head
        head.scale.set(eased * endScale, eased * endScale, 1);

        // Move star to center
        star.position.x = startPos.x + (endPos.x - startPos.x) * eased;
        star.position.y = startPos.y + (endPos.y - startPos.y) * eased;
        star.position.z = startPos.z + (endPos.z - startPos.z) * eased;

        // Reset rotation to face camera directly
        star.rotation.x = startRotation.x * (1 - eased);
        star.rotation.y = startRotation.y * (1 - eased);
        star.rotation.z = startRotation.z * (1 - eased);

        if (progress < 1) {
            requestAnimationFrame(animate);
        }
    }
    animate();
}

function animateCollapse(star) {
    const head = star.userData.headImage;
    const startScale = 1;
    const endScale = 0;
    const duration = 500;
    const startTime = Date.now();

    // Move back to original position
    const startPos = star.position.clone();
    const endPos = star.userData.originalPosition;

    // Store original rotation to restore it
    const originalRotation = star.userData.originalRotation || { x: 0, y: 0, z: 0 };

    function animate() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = easeInBack(progress);

        head.scale.set((1 - eased) * startScale, (1 - eased) * startScale, 1);

        // Move back to original position
        star.position.x = startPos.x + (endPos.x - startPos.x) * progress;
        star.position.y = startPos.y + (endPos.y - startPos.y) * progress;
        star.position.z = startPos.z + (endPos.z - startPos.z) * progress;

        // Restore original rotation
        star.rotation.x = originalRotation.x * progress;
        star.rotation.y = originalRotation.y * progress;
        star.rotation.z = originalRotation.z * progress;

        if (progress < 1) {
            requestAnimationFrame(animate);
        }
    }
    animate();
}

// Easing functions
function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeInBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return c3 * t * t * t - c1 * t * t;
}

// Create placeholder texture for each head
function createPlaceholderTexture(id) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // Different colors for each head
    const colors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8', '#C7B3E5', '#FFD93D', '#A8E6CF'];

    // Background circle
    ctx.fillStyle = colors[id % colors.length];
    ctx.beginPath();
    ctx.arc(128, 128, 120, 0, Math.PI * 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.arc(90, 100, 15, 0, Math.PI * 2);
    ctx.arc(166, 100, 15, 0, Math.PI * 2);
    ctx.fill();

    // Eye whites
    ctx.fillStyle = '#FFF';
    ctx.beginPath();
    ctx.arc(95, 95, 8, 0, Math.PI * 2);
    ctx.arc(171, 95, 8, 0, Math.PI * 2);
    ctx.fill();

    const texture = new THREE.CanvasTexture(canvas);
    return texture;
}

// Fade out all people except the selected one
function fadeOutOtherStars(selectedPerson) {
    const duration = 500;
    const startTime = Date.now();

    partyRoom.children.forEach(child => {
        if (child !== selectedPerson) {
            child.userData.fadingOut = true;
            child.userData.originalOpacity = child.material.opacity !== undefined ? child.material.opacity : 1;
        }
    });

    function animate() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);

        partyRoom.children.forEach(child => {
            if (child.userData.fadingOut) {
                if (child.material) {
                    child.material.transparent = true;
                    child.material.opacity = child.userData.originalOpacity * (1 - progress);
                }
            }
        });

        if (progress < 1) {
            requestAnimationFrame(animate);
        }
    }
    animate();
}

// Fade all people back in
function fadeInAllStars() {
    const duration = 500;
    const startTime = Date.now();

    function animate() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);

        partyRoom.children.forEach(child => {
            if (child.userData.fadingOut) {
                if (child.material) {
                    child.material.opacity = child.userData.originalOpacity * progress;
                }

                if (progress >= 1) {
                    child.userData.fadingOut = false;
                }
            }
        });

        if (progress < 1) {
            requestAnimationFrame(animate);
        }
    }
    animate();
}

// Horoscope display
function showHoroscope(star) {
    const horoscopeEl = document.getElementById('horoscope-text');
    const person = star.userData.person;
    const personMessages = messages[person];

    // Randomly select a message from this person's array
    const randomIndex = Math.floor(Math.random() * personMessages.length);
    const selectedMessage = personMessages[randomIndex];

    horoscopeEl.textContent = selectedMessage;
    horoscopeEl.classList.add('visible');
}

function hideHoroscope() {
    const horoscopeEl = document.getElementById('horoscope-text');
    horoscopeEl.classList.remove('visible');
}

// Goodbye message
function showGoodbyeMessage() {
    const horoscopeEl = document.getElementById('horoscope-text');
    horoscopeEl.textContent = "Come back tomorrow!";
    horoscopeEl.classList.add('visible');
}

function hideGoodbyeMessage() {
    const horoscopeEl = document.getElementById('horoscope-text');
    horoscopeEl.classList.remove('visible');
}

// Event listeners
renderer.domElement.addEventListener('mousedown', onPointerDown, false);
renderer.domElement.addEventListener('mousemove', onPointerMove, false);
renderer.domElement.addEventListener('mouseup', onPointerUp, false);
renderer.domElement.addEventListener('touchstart', onPointerDown, false);
renderer.domElement.addEventListener('touchmove', onPointerMove, false);
renderer.domElement.addEventListener('touchend', onPointerUp, false);

// Animation loop
let animationTime = 0;
function animate() {
    requestAnimationFrame(animate);
    animationTime += 0.016; // ~60fps

    // Update rainbow background shader
    rainbowMaterial.uniforms.time.value = animationTime;

    // Make party guests wander around with different behaviors
    partyRoom.children.forEach(person => {
        if (!person.userData.isExpanded) {
            // Change behavior every 10 seconds
            person.userData.behaviorChangeTimer--;
            if (person.userData.behaviorChangeTimer <= 0) {
                // Pick random behavior
                const behaviors = ['walk', 'shake', 'jump', 'walk_fast', 'walk_slow'];
                person.userData.currentBehavior = behaviors[Math.floor(Math.random() * behaviors.length)];
                person.userData.behaviorChangeTimer = 600; // Reset to 10 seconds
                person.userData.behaviorTimer = 0;

                // If shaking, set duration
                if (person.userData.currentBehavior === 'shake') {
                    person.userData.shakeDuration = 180; // Shake for 3 seconds
                }
            }

            // Execute current behavior
            switch(person.userData.currentBehavior) {
                case 'walk':
                    // Normal walking
                    person.userData.wanderDirection += (Math.random() - 0.5) * 0.1;
                    person.position.x += Math.cos(person.userData.wanderDirection) * 0.03;
                    person.position.y += Math.sin(person.userData.wanderDirection) * 0.03;
                    break;

                case 'walk_fast':
                    // Fast walking
                    person.userData.wanderDirection += (Math.random() - 0.5) * 0.15;
                    person.position.x += Math.cos(person.userData.wanderDirection) * 0.08;
                    person.position.y += Math.sin(person.userData.wanderDirection) * 0.08;
                    break;

                case 'walk_slow':
                    // Slow walking
                    person.userData.wanderDirection += (Math.random() - 0.5) * 0.05;
                    person.position.x += Math.cos(person.userData.wanderDirection) * 0.01;
                    person.position.y += Math.sin(person.userData.wanderDirection) * 0.01;
                    break;

                case 'shake':
                    // Violent shaking for a few seconds
                    if (person.userData.shakeDuration > 0) {
                        person.position.x += (Math.random() - 0.5) * 0.3;
                        person.position.y += (Math.random() - 0.5) * 0.3;
                        person.rotation.z = (Math.random() - 0.5) * 0.5;
                        person.userData.shakeDuration--;
                    } else {
                        // Done shaking, go back to walking
                        person.userData.currentBehavior = 'walk';
                        person.rotation.z = 0;
                    }
                    break;

                case 'jump':
                    // Jumping up and down
                    person.userData.jumpPhase += 0.15;
                    person.position.y = person.userData.originalY + Math.abs(Math.sin(person.userData.jumpPhase)) * 1.5;
                    // Still move while jumping
                    person.userData.wanderDirection += (Math.random() - 0.5) * 0.1;
                    person.position.x += Math.cos(person.userData.wanderDirection) * 0.02;
                    break;
            }

            // Keep within bounds
            if (person.position.x > 10) person.position.x = -10;
            if (person.position.x < -10) person.position.x = 10;
            if (person.position.y > 5) person.position.y = -5;
            if (person.position.y < -5) person.position.y = 5;

            person.userData.behaviorTimer++;
        }

        // Animate mouth and make dance if expanded
        if (person.userData.isExpanded && person.userData.headImage) {
            // Make the whole head bounce and sway
            const time = animationTime * 2;
            const bounce = Math.sin(time * 3) * 0.1;
            const sway = Math.sin(time * 1.5) * 0.05;
            const tilt = Math.sin(time * 2) * 0.1;

            person.userData.headImage.position.y = bounce;
            person.userData.headImage.position.x = sway;
            person.userData.headImage.rotation.z = tilt;

            // Animate mouth
            person.userData.headImage.children.forEach(mouth => {
                if (mouth.userData.isMouth) {
                    mouth.userData.mouthPhase += 0.1;
                    const mouthScale = 1 + Math.sin(mouth.userData.mouthPhase) * 0.3;
                    mouth.scale.set(1, mouthScale, 1);
                }
            });
        }
    });

    renderer.render(scene, camera);
}

// Handle window resize
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    updateBackgroundScale(); // Update background scaling
});

// Start animation
animate();
