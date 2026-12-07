export const drawBlueprint = () => {
  const c = document.createElement("canvas");
  c.width = 1600;
  c.height = 900;
  const g = c.getContext("2d")!;
  g.fillStyle = "#0e3a68";
  g.fillRect(0, 0, c.width, c.height);
  g.strokeStyle = "rgba(190,220,255,0.12)";
  g.lineWidth = 1;
  for (let x = 0; x <= c.width; x += 32) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, c.height);
    g.stroke();
  }
  for (let y = 0; y <= c.height; y += 32) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(c.width, y);
    g.stroke();
  }
  g.strokeStyle = "rgba(190,220,255,0.28)";
  for (let x = 0; x <= c.width; x += 160) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x, c.height);
    g.stroke();
  }
  for (let y = 0; y <= c.height; y += 160) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(c.width, y);
    g.stroke();
  }
  g.strokeStyle = "#f1f6ff";
  g.lineWidth = 6;
  g.strokeRect(400, 220, 800, 480);
  g.lineWidth = 4;
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.stroke();
  };
  line(760, 220, 760, 420);
  line(760, 500, 760, 700);
  line(760, 460, 1200, 460);
  line(980, 460, 980, 700);
  g.lineWidth = 2;
  g.beginPath();
  g.arc(760, 500, 80, -Math.PI / 2, 0);
  g.stroke();
  g.beginPath();
  g.arc(980, 460, 70, 0, Math.PI / 2);
  g.stroke();
  g.strokeStyle = "rgba(255,200,120,0.9)";
  g.fillStyle = "rgba(255,200,120,0.9)";
  g.lineWidth = 2;
  line(400, 760, 1200, 760);
  line(400, 748, 400, 772);
  line(1200, 748, 1200, 772);
  g.font = "28px ui-monospace, Menlo, monospace";
  g.textAlign = "center";
  g.fillText("12.00 m", 800, 800);
  g.fillStyle = "rgba(241,246,255,0.85)";
  g.font = "24px ui-monospace, Menlo, monospace";
  g.fillText("LIVING", 580, 340);
  g.fillText("KITCHEN", 870, 340);
  g.fillText("BEDROOM", 1090, 580);
  g.fillText("STUDY", 870, 580);
  g.textAlign = "left";
  g.fillText("AVS / SCENE GRAPH / PLAN 01", 60, 850);
  return c;
};
