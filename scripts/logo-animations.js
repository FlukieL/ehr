/**
 * Logo Animations Module
 * 
 * Handles random logo animations on page load, at intervals, and on click.
 * Also handles header collapse/expand on mobile devices.
 * 
 * @module logo-animations
 */

/**
 * Available animation classes
 * @type {Array<string>}
 */
const animations = [
    'logo-animate-pulse',
    'logo-animate-bounce',
    'logo-animate-shake',
    'logo-animate-glow',
    'logo-animate-zoom',
    'logo-animate-wobble',
    'logo-animate-slide',
    'logo-animate-fade',
    'logo-animate-flip',
    'logo-animate-squash',
    'logo-animate-elastic',
    'logo-animate-wave',
    'logo-animate-blur',
    'logo-animate-jiggle',
    'logo-animate-squeeze',
    'logo-animate-float',
    'logo-animate-stretch'
];

/**
 * Currently active animation interval
 * @type {number|null}
 */
let animationInterval = null;

/**
 * Gets a random animation class
 * 
 * @returns {string} A random animation class name
 * @private
 */
function getRandomAnimation() {
    const randomIndex = Math.floor(Math.random() * animations.length);
    return animations[randomIndex];
}

/**
 * Plays a random animation on the logo
 * 
 * @example
 * playRandomAnimation();
 */
export function playRandomAnimation() {
    const logo = document.querySelector('.logo');
    
    if (!logo) {
        return;
    }

    // Remove any existing animation classes
    animations.forEach(anim => {
        logo.classList.remove(anim);
    });

    // Get a random animation
    const randomAnim = getRandomAnimation();
    
    // Force reflow to ensure animation restarts
    void logo.offsetWidth;
    
    // Add the animation class
    logo.classList.add(randomAnim);
    
    // Remove the animation class after it completes
    const animationDuration = 1500; // Max duration of any animation
    setTimeout(() => {
        logo.classList.remove(randomAnim);
    }, animationDuration);
}

/**
 * Initialises logo animations
 * 
 * Sets up:
 * - Animation on page load
 * - Animation every 69 seconds
 * - Animation on logo click
 * - Automatic mobile mode when navigation overflows
 * 
 * @example
 * initLogoAnimations();
 */
export function initLogoAnimations() {
    const logo = document.querySelector('.logo');
    
    if (!logo) {
        console.warn('Logo element not found');
        return;
    }

    // Play animation on page load
    playRandomAnimation();

    // Play animation every 69 seconds
    animationInterval = setInterval(() => {
        playRandomAnimation();
    }, 69000); // 69 seconds in milliseconds

    // Play animation on logo click and toggle header on mobile
    logo.addEventListener('click', (e) => {
        e.preventDefault();
        playRandomAnimation();
        
        // Only the stacked phone menu can be collapsed; every other layout
        // keeps the menu visible on a single row
        if (usesStackedMenu()) {
            toggleHeaderCollapse();
        }
    });

    // Never leave the menu hidden after rotating or resizing out of the stacked layout
    const header = document.querySelector('.header');

    if (header) {
        window.addEventListener('resize', () => {
            if (!usesStackedMenu()) {
                header.classList.remove('collapsed');
            }
        });
    }

    console.log('Logo animations initialised');
}

/**
 * Stops the animation interval (useful for cleanup)
 * 
 * @example
 * stopLogoAnimations();
 */
export function stopLogoAnimations() {
    if (animationInterval) {
        clearInterval(animationInterval);
        animationInterval = null;
    }
}

/**
 * Checks if the menu is stacked below the logo (narrow screens, except phones on their side)
 * Matches the breakpoints in styles/main.css
 * 
 * @returns {boolean} True if the stacked menu is in use, false otherwise
 * @private
 */
function usesStackedMenu() {
    return window.matchMedia('(max-width: 768px)').matches
        && !window.matchMedia('(orientation: landscape) and (max-height: 500px)').matches;
}

/**
 * Toggles the header collapse/expand state on mobile
 * 
 * @private
 */
function toggleHeaderCollapse() {
    const header = document.querySelector('.header');
    const nav = header?.querySelector('.nav');
    
    if (!header || !nav) {
        return;
    }

    const isCurrentlyCollapsed = header.classList.contains('collapsed');
    
    if (isCurrentlyCollapsed) {
        // Expanding: clear any inline max-height first to let CSS handle the transition
        nav.style.maxHeight = '';
        // Force reflow to ensure the style is cleared and transitions can start together
        void nav.offsetHeight;
        void header.offsetHeight;
        // Remove collapsed class - CSS will handle the transition smoothly
        // This triggers both nav max-height and main-content margin-top transitions simultaneously
        header.classList.remove('collapsed');
        // Force another reflow to ensure transitions start
        requestAnimationFrame(() => {
            void nav.offsetHeight;
        });
        // After transition completes, clean up any inline styles
        const transitionDuration = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--transition-speed')) || 0.4;
        setTimeout(() => {
            if (!header.classList.contains('collapsed')) {
                // Ensure no inline max-height interferes with natural height
                nav.style.maxHeight = '';
            }
        }, transitionDuration * 1000 + 50);
    } else {
        // Collapsing: clear any inline max-height first to allow CSS transition to work smoothly
        nav.style.maxHeight = '';
        // Force reflow to ensure the style is cleared before adding collapsed class
        void nav.offsetHeight;
        // Now add collapsed class - CSS will handle the transition smoothly
        header.classList.add('collapsed');
        // Reset max-height after collapse completes to clean up
        const transitionDuration = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--transition-speed')) || 0.4;
        setTimeout(() => {
            if (header.classList.contains('collapsed')) {
                nav.style.maxHeight = '';
            }
        }, transitionDuration * 1000 + 50);
    }
}

