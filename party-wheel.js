(() => {
  const turn = 2 * Math.PI;
  const palette = [
    ['#a8326c', '#3d0d27'], ['#7a2452', '#2a0819'], ['#b84a7e', '#46102e'], ['#8c2b5d', '#300a1f'],
    ['#9e3a6a', '#380c25'], ['#6e2048', '#250716'], ['#b5577f', '#4a1431'], ['#842a57', '#2d091c']
  ];
  const FONT = '"Segoe UI Variable Display", "Segoe UI Variable", "Segoe UI", system-ui, Roboto, Arial, sans-serif';
  const easeOut = t => 1 - Math.pow(1 - t, 4);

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
      const rim = radius * .955;
      const step = turn / Math.max(players.length, 1);
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.translate(radius, radius);

      players.forEach((name, index)=>{
        const angle = -Math.PI / 2 + index * step;
        const [light, dark] = palette[index % palette.length];
        const fill = ctx.createRadialGradient(0, 0, radius * .12, 0, 0, rim);
        fill.addColorStop(0, dark);
        fill.addColorStop(.75, light);
        fill.addColorStop(1, dark);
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
        ctx.lineWidth = 4;
        ctx.strokeStyle = 'rgba(255,77,166,.45)';
        ctx.stroke();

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
        ctx.lineJoin = 'round';
        ctx.lineWidth = fontSize * .16;
        ctx.strokeStyle = 'rgba(30,0,40,.75)';
        ctx.strokeText(name, outer, 0, maxWidth);
        ctx.fillStyle = '#fff';
        ctx.fillText(name, outer, 0, maxWidth);
        ctx.restore();
      });

      // Gold rim with bulbs.
      ctx.beginPath();
      ctx.arc(0, 0, rim + radius * .022, 0, turn);
      ctx.lineWidth = radius * .05;
      const gold = ctx.createLinearGradient(-radius, -radius, radius, radius);
      gold.addColorStop(0, '#d9a9c6'); gold.addColorStop(.5, '#8c2b5d'); gold.addColorStop(1, '#d9a9c6');
      ctx.strokeStyle = gold;
      ctx.stroke();
      const bulbs = 24;
      for(let i = 0; i < bulbs; i++){
        const a = i * turn / bulbs;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (rim + radius * .022), Math.sin(a) * (rim + radius * .022), radius * .014, 0, turn);
        ctx.fillStyle = i % 2 ? '#ffe9f5' : '#d9a9c6';
        ctx.fill();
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
      let lastSlice = Math.floor(start / slice);
      this.token = {};
      const token = this.token;

      await new Promise(resolve=>{
        const frame = now=>{
          if(token !== this.token) return resolve(false);
          const t = Math.min(1, (now - began) / duration);
          const deg = start + (end - start) * easeOut(t);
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
      this.frame.classList.remove('landed');
      if(this.winner >= 0){ this.winner = -1; this.render(); }
    }
  };
})();
