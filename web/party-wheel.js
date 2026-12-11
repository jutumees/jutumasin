(() => {
  const turn = 2 * Math.PI;
  const palette = [
    ['#d4518a', '#4a1230'], ['#4677d6', '#14244f'], ['#2fa596', '#0e3b36'], ['#8f62da', '#2e1a52'],
    ['#e2705f', '#521a16'], ['#43a872', '#123d27'], ['#c84aa4', '#47123a'], ['#5e68cf', '#1c1f4f'],
    ['#3f9bd0', '#123449'], ['#a8558f', '#3a1532']
  ];
  const FONT = '"Segoe UI Variable Display", "Segoe UI Variable", "Segoe UI", system-ui, Roboto, Arial, sans-serif';
  const easeOut = t => 1 - Math.pow(1 - t, 4);
  // Tiny wind-up backwards before the spin, then a long ease-out.
  const windUp = .07;
  const spinEase = t => t < windUp
    ? -.0018 * Math.sin(Math.PI * t / windUp)
    : easeOut((t - windUp) / (1 - windUp));

  window.PartyWheel = class {
    constructor(canvas){
      this.canvas = canvas;
      this.context = canvas.getContext('2d');
      this.frame = canvas.closest('.wheelFrame');
      this.pointer = this.frame.querySelector('.wheelPointer');
      this.players = [];
      this.rotation = 0;
      this.spinning = false;
      this.winner = -1;
    }

    draw(players){
      if(players === this.players) return;
      this.cancel();
      this.players = players;
      this.winner = -1;
      this.render();
    }

    render(){
      const players = this.players;
      const ctx = this.context;
      const size = this.canvas.width;
      const radius = size / 2;
      const rim = radius * .925;
      const step = turn / Math.max(players.length, 1);
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.translate(radius, radius);

      players.forEach((name, index)=>{
        const angle = -Math.PI / 2 + index * step;
        const [light, dark] = palette[index % palette.length];
        const fill = ctx.createRadialGradient(0, 0, radius * .12, 0, 0, rim);
        fill.addColorStop(0, dark);
        fill.addColorStop(.85, light);
        fill.addColorStop(1, light);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, rim, angle - step / 2, angle + step / 2);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        if(this.winner >= 0 && this.winner !== index){
          ctx.fillStyle = 'rgba(10,0,20,.58)';
          ctx.fill();
        }
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(10,0,12,.45)';
        ctx.stroke();
        // Fine light line on each slice border for a crisp, finished edge.
        if(players.length > 1){
          ctx.beginPath();
          ctx.moveTo(Math.cos(angle - step / 2) * radius * .16, Math.sin(angle - step / 2) * radius * .16);
          ctx.lineTo(Math.cos(angle - step / 2) * rim, Math.sin(angle - step / 2) * rim);
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = 'rgba(255,233,245,.22)';
          ctx.stroke();
        }

        ctx.save();
        ctx.rotate(angle);
        const outer = rim * .9;
        const inner = radius * .2;
        const maxWidth = outer - inner;
        const chord = 2 * (radius * .55) * Math.sin(Math.min(step, Math.PI) / 2);
        ctx.font = `900 100px ${FONT}`;
        const measured = ctx.measureText(name).width || 1;
        const fontSize = Math.max(22, Math.min(130, 100 * maxWidth / measured, chord * .62));
        ctx.font = `900 ${fontSize}px ${FONT}`;
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.shadowColor = 'rgba(0,0,0,.55)';
        ctx.shadowBlur = fontSize * .18;
        ctx.shadowOffsetY = fontSize * .05;
        ctx.fillStyle = '#fff';
        ctx.fillText(name, outer, 0, maxWidth);
        ctx.shadowColor = 'transparent';
        ctx.restore();
      });

      // Soft inner shadow so the slices sink into the rim.
      const shade = ctx.createRadialGradient(0, 0, rim * .78, 0, 0, rim);
      shade.addColorStop(0, 'rgba(0,0,0,0)');
      shade.addColorStop(1, 'rgba(0,0,0,.32)');
      ctx.beginPath(); ctx.arc(0, 0, rim, 0, turn); ctx.fillStyle = shade; ctx.fill();
      // Soft centre glow behind the hub.
      const core = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * .34);
      core.addColorStop(0, 'rgba(255,200,230,.16)');
      core.addColorStop(1, 'rgba(255,200,230,0)');
      ctx.beginPath(); ctx.arc(0, 0, radius * .34, 0, turn); ctx.fillStyle = core; ctx.fill();

      // Clean dark rim with a fine light edge on both sides and a peg at every slice border.
      const band = radius - rim;
      ctx.beginPath(); ctx.arc(0, 0, rim + band / 2, 0, turn);
      ctx.lineWidth = band; ctx.strokeStyle = '#14000f'; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, rim + 2, 0, turn);
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, radius - 4, 0, turn);
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(255,77,166,.55)'; ctx.stroke();
      if(players.length > 1){
        players.forEach((_, index)=>{
          const a = -Math.PI / 2 + index * step - step / 2;
          const r = rim + band / 2;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * r, Math.sin(a) * r, band * .2, 0, turn);
          ctx.fillStyle = '#ffe9f5';
          ctx.shadowColor = 'rgba(255,77,166,.8)'; ctx.shadowBlur = 12;
          ctx.fill();
          ctx.shadowBlur = 0;
        });
      }
      ctx.restore();
    }

    async spin(onLand, exclude = null){
      if(this.spinning || this.players.length < 2) return;
      this.spinning = true;
      if(this.winner >= 0){ this.winner = -1; this.render(); }
      const count = this.players.length;
      const choices = this.players.map((_, i)=>i).filter(i=>this.players[i] !== exclude);
      const index = choices[Math.floor(Math.random() * choices.length)];
      const player = this.players[index];
      const slice = 360 / count;
      const goal = ((360 - index * slice + (Math.random() - .5) * slice * .7) % 360 + 360) % 360;
      const start = this.rotation;
      const end = start + 360 * (7 + Math.floor(Math.random() * 3)) + ((goal - start) % 360 + 360) % 360;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const duration = reduced ? 1 : 7000 + Math.random() * 1200;
      const began = performance.now();
      this.frame.classList.add('spinning');
      let lastSlice = Math.floor(start / slice);
      this.token = {};
      const token = this.token;

      await new Promise(resolve=>{
        const frame = now=>{
          if(token !== this.token) return resolve(false);
          const t = Math.min(1, (now - began) / duration);
          const deg = start + (end - start) * (reduced ? t : spinEase(t));
          this.canvas.style.transform = `rotate(${deg}deg)`;
          const current = Math.floor((deg + slice / 2) / slice);
          if(current !== lastSlice && this.pointer && !reduced){
            lastSlice = current;
            this.pointer.classList.remove('tick');
            void this.pointer.offsetWidth;
            this.pointer.classList.add('tick');
          }
          if(t < 1) this.raf = requestAnimationFrame(frame);
          else resolve(true);
        };
        this.raf = requestAnimationFrame(frame);
      }).then(done=>{
        this.frame.classList.remove('spinning');
        if(!done) return;
        this.rotation = end % 360;
        this.canvas.style.transform = `rotate(${this.rotation}deg)`;
        this.winner = index;
        this.render();
        this.frame.classList.add('landed');
        onLand(player);
        this.revealTimer = setTimeout(()=>{
          this.spinning = false;
          this.frame.classList.remove('landed');
          this.winner = -1;
          this.render();
          onLand(player, true);
        }, reduced ? 250 : 1600);
      });
    }

    cancel(){
      this.token = null;
      cancelAnimationFrame(this.raf);
      clearTimeout(this.revealTimer);
      this.spinning = false;
      this.frame.classList.remove('landed', 'spinning');
      if(this.winner >= 0){ this.winner = -1; this.render(); }
    }
  };
})();
