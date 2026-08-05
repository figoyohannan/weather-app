/**
 * Weather Canvas Animation Engine
 * Creates ambient background particle effects for Sun, Rain, Snow, Stars, and Storms.
 */

class WeatherCanvas {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext('2d');
    this.particles = [];
    this.weatherType = 'sunny'; // 'sunny', 'night', 'rainy', 'snowy', 'stormy', 'cloudy'
    this.animationId = null;

    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
  }

  resizeCanvas() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
    this.initParticles();
  }

  setWeatherTheme(theme) {
    this.weatherType = theme;
    document.body.setAttribute('data-theme', theme);
    this.initParticles();
  }

  initParticles() {
    this.particles = [];
    const count = this.getParticleCount();

    for (let i = 0; i < count; i++) {
      this.particles.push(this.createParticle());
    }
  }

  getParticleCount() {
    switch (this.weatherType) {
      case 'rainy': return 160;
      case 'snowy': return 120;
      case 'stormy': return 200;
      case 'night': return 100;
      case 'sunny': return 30;
      case 'cloudy': return 25;
      default: return 40;
    }
  }

  createParticle() {
    const w = this.canvas.width;
    const h = this.canvas.height;

    switch (this.weatherType) {
      case 'rainy':
      case 'stormy':
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          length: Math.random() * 20 + 10,
          speed: Math.random() * 12 + 10,
          opacity: Math.random() * 0.5 + 0.3,
          thickness: Math.random() * 1.5 + 0.5
        };

      case 'snowy':
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          radius: Math.random() * 4 + 1,
          speedY: Math.random() * 1.5 + 0.5,
          speedX: Math.random() * 1 - 0.5,
          opacity: Math.random() * 0.7 + 0.3
        };

      case 'night':
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          radius: Math.random() * 2 + 0.5,
          opacity: Math.random() * 0.8 + 0.2,
          twinkleSpeed: Math.random() * 0.02 + 0.005,
          twinkleDir: Math.random() > 0.5 ? 1 : -1
        };

      case 'sunny':
      default:
        return {
          x: Math.random() * w,
          y: Math.random() * h,
          radius: Math.random() * 25 + 10,
          speedX: (Math.random() - 0.5) * 0.3,
          speedY: (Math.random() - 0.5) * 0.3,
          opacity: Math.random() * 0.25 + 0.05
        };
    }
  }

  start() {
    if (this.animationId) cancelAnimationFrame(this.animationId);
    const render = () => {
      this.updateAndDraw();
      this.animationId = requestAnimationFrame(render);
    };
    render();
  }

  updateAndDraw() {
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];

      if (this.weatherType === 'rainy' || this.weatherType === 'stormy') {
        // Draw Rain Streak
        this.ctx.beginPath();
        this.ctx.moveTo(p.x, p.y);
        this.ctx.lineTo(p.x - p.length * 0.2, p.y + p.length);
        this.ctx.strokeStyle = `rgba(186, 230, 253, ${p.opacity})`;
        this.ctx.lineWidth = p.thickness;
        this.ctx.stroke();

        p.y += p.speed;
        p.x -= p.speed * 0.2;

        if (p.y > this.canvas.height) {
          p.y = -20;
          p.x = Math.random() * this.canvas.width;
        }
      } else if (this.weatherType === 'snowy') {
        // Draw Snowflake
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        this.ctx.fillStyle = `rgba(255, 255, 255, ${p.opacity})`;
        this.ctx.fill();

        p.y += p.speedY;
        p.x += Math.sin(p.y * 0.02) * p.speedX;

        if (p.y > this.canvas.height) {
          p.y = -10;
          p.x = Math.random() * this.canvas.width;
        }
      } else if (this.weatherType === 'night') {
        // Draw Twinkling Star
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        this.ctx.fillStyle = `rgba(248, 250, 252, ${p.opacity})`;
        this.ctx.fill();

        p.opacity += p.twinkleSpeed * p.twinkleDir;
        if (p.opacity >= 0.95 || p.opacity <= 0.15) {
          p.twinkleDir *= -1;
        }
      } else {
        // Draw Floating Sun Orb
        this.ctx.beginPath();
        this.ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        this.ctx.fillStyle = `rgba(251, 191, 36, ${p.opacity})`;
        this.ctx.fill();

        p.x += p.speedX;
        p.y += p.speedY;

        if (p.x < -50 || p.x > this.canvas.width + 50) p.speedX *= -1;
        if (p.y < -50 || p.y > this.canvas.height + 50) p.speedY *= -1;
      }
    }
  }
}

// Global instance
window.weatherCanvas = new WeatherCanvas('weather-canvas');
window.weatherCanvas.start();
