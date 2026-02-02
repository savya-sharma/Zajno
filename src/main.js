import * as THREE from 'three';
import Lenis from 'lenis';
import vertex from './shaders/vertex.glsl'
import fragment from './shaders/fragment.glsl'
import gsap from 'gsap';

// Define desktop min width (you can adjust as needed)
const DESKTOP_MIN_WIDTH = 1024;

if (window.innerWidth >= DESKTOP_MIN_WIDTH) {
  // Initialize Lenis
  const lenis = new Lenis({
    autoRaf: true,
    lerp: 0.1,
    smoothWheel: true,
    smoothTouch: false
  });

  const scene = new THREE.Scene();
  const distance = 600;
  const fov = 2 * Math.atan((window.innerHeight / 2) / distance) * (180 / Math.PI);
  const camera = new THREE.PerspectiveCamera(
    fov,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );
  camera.position.z = distance;

  const renderer = new THREE.WebGLRenderer({
    canvas: document.querySelector("canvas"),
    alpha: true
  });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const images = document.querySelectorAll("img");
  const planes = [];

  // Helper to ensure correct image/texture mapping also on resize
  function setPlaneGeometry(plane, image) {
    const imageBounds = image.getBoundingClientRect();
    // For changing geometry size on resize, we must dispose old geometry
    if (plane.geometry) plane.geometry.dispose();
    plane.geometry = new THREE.PlaneGeometry(imageBounds.width, imageBounds.height);
    plane.position.set(
      imageBounds.left - window.innerWidth / 2 + imageBounds.width / 2,
      -imageBounds.top + window.innerHeight / 2 - imageBounds.height / 2,
      0
    );
  }

  images.forEach(image => {
    const imageBounds = image.getBoundingClientRect();
    const texture = new THREE.TextureLoader().load(
      image.src,
      // onLoad callback - For some images that change size after load
      () => {
        // in case img size wasn't available at construction time,
        // update the plane geometry afterwards (for cached image loads)
        setTimeout(() => updatePlanePosition(), 0);
      }
    );
    // Make sure texture resamples smoothly
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uTexture: {
          value: texture
        },
        uMouse: {
          value: new THREE.Vector2(0.5, 0.5)
        },
        uHover: {
          value: 0
        }
      },
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    const geometry = new THREE.PlaneGeometry(imageBounds.width, imageBounds.height)
    const plane = new THREE.Mesh(geometry, material);
    plane.position.set(
      imageBounds.left - window.innerWidth / 2 + imageBounds.width / 2,
      -imageBounds.top + window.innerHeight / 2 - imageBounds.height / 2,
      0
    );
    planes.push(plane);
    scene.add(plane);
  });

  function updatePlanePosition() {
    planes.forEach((plane, index) => {
      const image = images[index];
      // If size changed, update geometry and position
      setPlaneGeometry(plane, image);
    });
  }

  // lenis.on('scroll', updatePlanePosition);

  function animate() {
    requestAnimationFrame(animate);
    updatePlanePosition();
    renderer.render(scene, camera);
  }
  animate();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);

    // Update planes to match new image bounds
    updatePlanePosition();
    // Also update texture aspect if necessary (for strict fit: cover/contain etc.)
  });

  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();

  window.addEventListener('mousemove', (e) => {
    // Normalized device coordinates for raycasting
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = - (e.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(planes);

    // Always reset uHover for all planes before testing intersections
    planes.forEach(plane => {
      gsap.to(plane.material.uniforms.uHover, { value: 0, duration: 2 });
    });

    // If there is a hit, update only the hovered plane uniforms
    if (intersects.length > 0) {
      const intersected = intersects[0];
      if (intersected.uv) {
        gsap.to(intersected.object.material.uniforms.uMouse.value, {
          x: intersected.uv.x,
          y: intersected.uv.y,
          duration: 0.6,           // Increase duration for smoother animation
          ease: "power3.out"       // Use a smooth easing function
        });
        gsap.to(intersected.object.material.uniforms.uHover, {
          value: 1,
          duration: 2,             // Slightly increase duration for a smoother fade-in
          ease: "power2.out"
        });
      }
    }
  });
} else {
  document.getElementById('canvas').style.display = 'none';
  document.querySelectorAll('img').forEach(img => {
    img.style.opacity = 1;
  })
}
