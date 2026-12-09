(() => {
  const turn = 2 * Math.PI;
  const colors = ['#7a3df0', '#bd287c', '#205db0', '#702abc', '#ae3b69', '#176e77'];

  window.PartyWheel = class {
    constructor(canvas){
      this.canvas = canvas;
      this.context = canvas.getContext('2d');
      this.players = [];
      this.rotation = 0;
      this.spinning = false;
    }

    draw(players){
      if(players === this.players) return;
      this.cancel();
      this.players = players;
      const ctx = this.context;
      const radius = this.canvas.width / 2;
      const step = turn / players.length;
      ctx.clearRect(0, 0, radius * 2, radius * 2);
      ctx.save();
      ctx.translate(radius, radius);
      players.forEach((name, index)=>{
        const angle = -Math.PI / 2 + index * step;
        const fill = ctx.createRadialGradient(0, 0, radius * .15, 0, 0, radius);
        fill.addColorStop(0, '#24143d');
        fill.addColorStop(1, colors[index % colors.length]);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, radius - 5, angle - step / 2, angle + step / 2);
        ctx.closePath();
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#e9d9ff70';
        ctx.stroke();
        ctx.save();
        ctx.rotate(angle);
        ctx.translate(radius * .63, 0);
        if(Math.cos(angle) < -.001) ctx.rotate(Math.PI);
        ctx.font = '800 48px system-ui';
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(name, 0, 0, radius * .59);
        ctx.restore();
      });
      ctx.restore();
    }

    async spin(onLand){
      if(this.spinning || this.players.length < 2) return;
      this.spinning = true;
      const index = Math.floor(Math.random() * this.players.length);
      const player = this.players[index];
      const slice = 360 / this.players.length;
      const goal = (360 - index * slice + (Math.random() - .5) * slice * .55) % 360;
      const end = this.rotation + 1800 + (goal - this.rotation + 720) % 360;
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const animation = this.canvas.animate([
        {transform: `rotate(${this.rotation}deg)`},
        {transform: `rotate(${end}deg)`}
      ], {duration: reduced ? 1 : 3300, easing: 'cubic-bezier(.12,.75,.19,1)', fill: 'forwards'});
      this.animation = animation;
      try { await animation.finished; } catch (_) { return; }
      this.rotation = end % 360;
      this.canvas.style.transform = `rotate(${this.rotation}deg)`;
      animation.cancel();
      onLand(player);
      this.revealTimer = setTimeout(()=>{
        this.spinning = false;
        onLand(player, true);
      }, reduced ? 250 : 1000);
    }

    cancel(){
      this.animation?.cancel();
      clearTimeout(this.revealTimer);
      this.spinning = false;
      this.rotation = 0;
      this.canvas.style.transform = '';
    }
  };
})();
