const canvas = document.getElementById("maze");
const ctx = canvas.getContext("2d");
const cellSize = 50;


// ================= MAZE =================
// 1 = wall, 0 = path, 2 = exit
const maze = [
  [1,1,1,1,1,1,1,1,1,1],
  [1,0,0,0,1,0,0,0,0,1],
  [1,0,1,0,1,0,1,1,0,1],
  [1,0,1,0,0,0,0,1,0,1],
  [1,0,1,1,1,1,0,1,0,1],
  [1,0,0,0,0,1,0,1,0,1],
  [1,1,1,1,0,1,0,1,0,1],
  [1,0,0,0,0,0,0,0,0,1],
  [1,1,1,1,1,1,1,1,2,1]
];

// ================= ROBOT =================
let robot = {
  x: 1,
  y: 1,
  px: 1 * cellSize + cellSize / 2,
  py: 1 * cellSize + cellSize / 2,
  speed: 2
};

let path = [];
let pathIndex = 0;
let moving = false;
let manual = false;
let dir = 1; // start facing RIGHT

// ================= DRAW =================
function draw() {
  ctx.clearRect(0,0,canvas.width,canvas.height);

  for (let y=0;y<maze.length;y++) {
    for (let x=0;x<maze[0].length;x++) {
      if(maze[y][x]===1) ctx.fillStyle="black";
      else if(maze[y][x]===2) ctx.fillStyle="gold";
      else continue;
      ctx.fillRect(x*cellSize,y*cellSize,cellSize,cellSize);
    }
  }

  // draw path
  if(path.length){
    ctx.strokeStyle="blue";
    ctx.beginPath();
    path.forEach((p,i)=>{
      let cx=p.x*cellSize+cellSize/2;
      let cy=p.y*cellSize+cellSize/2;
      i===0 ? ctx.moveTo(cx,cy) : ctx.lineTo(cx,cy);
    });
    ctx.stroke();
  }

  // robot
  ctx.fillStyle="red";
  ctx.beginPath();
  ctx.arc(robot.px,robot.py,10,0,Math.PI*2);
  ctx.fill();
}

// ================= A* PATHFINDING =================
function aStar() {
  let start = {x: robot.x, y: robot.y};
  let goal;
  for(let y=0;y<maze.length;y++)
    for(let x=0;x<maze[0].length;x++)
      if(maze[y][x]===2) goal={x,y};

  let open=[start], came={}, g={}, f={};
  const key=p=>`${p.x},${p.y}`;
  g[key(start)] = 0;
  f[key(start)] = heuristic(start,goal);

  while(open.length){
    open.sort((a,b)=>f[key(a)]-f[key(b)]);
    let current = open.shift();
    if(current.x===goal.x && current.y===goal.y) return reconstruct(came,current).slice(1);

    for(let n of neighbors(current)){
      let t = g[key(current)] + 1;
      if(g[key(n)]===undefined || t<g[key(n)]){
        came[key(n)] = current;
        g[key(n)] = t;
        f[key(n)] = t + heuristic(n,goal);
        if(!open.find(p=>p.x===n.x && p.y===n.y)) open.push(n);
      }
    }
  }
  return [];
}

function heuristic(a,b){ return Math.abs(a.x-b.x)+Math.abs(a.y-b.y); }
function neighbors(p){
  return [[1,0],[-1,0],[0,1],[0,-1]]
    .map(d=>({x:p.x+d[0], y:p.y+d[1]}))
    .filter(n=>maze[n.y][n.x]!==1);
}
function reconstruct(c,current){
  let path=[current];
  while(c[`${current.x},${current.y}`]){
    current = c[`${current.x},${current.y}`];
    path.unshift(current);
  }
  return path;
}

// ================= FOLLOW PATH =================
function followPath(){
  if(pathIndex>=path.length){ moving=false; return; }
  let target = path[pathIndex];

  let tx = target.x*cellSize + cellSize/2;
  let ty = target.y*cellSize + cellSize/2;

  let dx = tx - robot.px;
  let dy = ty - robot.py;
  let dist = Math.hypot(dx,dy);

  if(dist < robot.speed){
    robot.px = tx;
    robot.py = ty;
    robot.x = target.x;
    robot.y = target.y;
    pathIndex++;
    if(maze[robot.y][robot.x]===2){
      moving=false;
      alert("✅ Exit reached!");
    }
  } else {
    robot.px += robot.speed*dx/dist;
    robot.py += robot.speed*dy/dist;
  }
}

// ================= UPDATE LOOP =================
function update(){
  if (moving && !manual) {
    followPath();
  } else if (wallFollow && !manual) {
    wallFollowStep();
  }

  draw();
  requestAnimationFrame(update);
}


// ================= JOYSTICK CONTROL =================
document.addEventListener("keydown", e=>{
  let dx=0, dy=0;
  if(e.key==="ArrowUp"||e.key==="w") dy=-1;
  if(e.key==="ArrowDown"||e.key==="s") dy=1;
  if(e.key==="ArrowLeft"||e.key==="a") dx=-1;
  if(e.key==="ArrowRight"||e.key==="d") dx=1;

  let nx = robot.x + dx;
  let ny = robot.y + dy;

  if(maze[ny][nx]!==1){
    robot.x = nx;
    robot.y = ny;
    robot.px = nx*cellSize+cellSize/2;
    robot.py = ny*cellSize+cellSize/2;
    path=[]; pathIndex=0;
    manual = true;
    setTimeout(()=>manual=false,100); // small delay to allow A* resume
  }
});

// ================= BUTTONS =================
// ======== START / RESET ========
function start(){
  robot.x = 1;
  robot.y = 1;
  robot.px = 1 * cellSize + cellSize / 2;
  robot.py = 1 * cellSize + cellSize / 2;

  path = [];
  pathIndex = 0;
  moving = false;
  manual = false;
  wallFollow = false;
  dir = 1; // face RIGHT again
}


// ======== TOGGLE WALL FOLLOW ========
function toggleWallFollow(){
  if (!moving) {
    wallFollow = !wallFollow;
    path = [];
    pathIndex = 0;
    manual = false;
  }
}

// ======== WALL FOLLOW STEP (LEFT-HAND RULE) ========
function wallFollowStep(){
  if (!wallFollow) return;

  // direction deltas: Up, Right, Down, Left
  const dx = [0, 1, 0, -1];
  const dy = [-1, 0, 1, 0];

  // left-hand rule priority
  const checks = [
    (dir + 3) % 4, // left
    dir,           // forward
    (dir + 1) % 4, // right
    (dir + 2) % 4  // back
  ];

  for (let ndir of checks) {
    let nx = robot.x + dx[ndir];
    let ny = robot.y + dy[ndir];

    if (maze[ny][nx] !== 1) {
      dir = ndir;              // update facing direction
      moveRobotTo(nx, ny);     // move ONE cell
      break;
    }
  }
}



function solveAStar(){
  path = aStar();
  pathIndex=0;
  moving=true;
  manual=false;
}

update();
