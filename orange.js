/** motion: the figure that demonstrates it, if there is one. */
const pushups = { name: "Pushups", seconds: 60, notes: "It's about quality, not quantity. Go all the way down.", motion: "push-up" };
const squatJumps = {
  name: "Squat Jumps", seconds: 60, motion: "squat-jumps",
  notes: "Squat to 90 degrees, jump up explosively, land lightly and repeat. Don't pause between jumps.",
};

export const orange = {
  name: "Orange",
  exercises: [
    { name: "Running V Sit", seconds: 90, motion: "running-v-sit",
      notes: "Sit in a V position, legs straight. Move arms fast in a running motion." },
    pushups,
    { name: "V-ups", seconds: 90,
      notes: "On your back, legs straight, arms straight overhead, parallel to the ground. Contract your abs and snap upper and lower body up to form a V." },
    { name: "Russian Hamstring", seconds: 120, switchesSides: true, motion: "russian-hamstring",
      notes: "Seated, legs straight, one crossed over the other, hands behind hips. Lift hips so only heels and hands touch the ground. Drive hips up and down. 60 seconds each leg." },
    { name: "Leg Raises", seconds: 90,
      notes: "On your back. Keep legs straight and raise to 90 degrees. Lower to just above the ground. Repeat." },
    squatJumps,
    { name: "Standing Around the World", seconds: 90, switchesSides: true, motion: "standing-around-the-world",
      notes: "Hold a med ball with straight arms. Make large circles: overhead, down to the ground, back up. 45 seconds each way." },
    { name: "Bicycle", seconds: 90,
      notes: "On your back, legs bent. Crunch up, right elbow to left knee, then left elbow to right knee. Alternate." },
    pushups,
    { name: "Flutter Kicks", seconds: 60, motion: "flutter-kicks",
      notes: "On your back, legs straight and 6 inches off the ground. Small alternating flutter kicks." },
    { name: "Russian Twists", seconds: 90,
      notes: "Seated, legs off the ground, knees bent, holding a med ball. Rotate shoulders fully side to side." },
    { name: "Burpees", seconds: 75,
      notes: "Jump up. On landing, place hands on the ground and jump feet back to pushup position. Jump feet back to hands and jump up. Repeat." },
    { name: "Straight Arm Toe Touches", seconds: 90, motion: "straight-arm-toe-touches",
      notes: "On your back, legs straight up, arms straight, holding a med ball. Reach the ball to your toes." },
    { name: "Leg Lift & Roll Up", seconds: 90, motion: "leg-lift-roll-up",
      notes: "On your back, legs straight. Raise legs off the ground, lower, then curl knees to chest, rolling your lower back off the ground. Extend legs and repeat." },
    { name: "Praying Sit-Ups", seconds: 90,
      notes: "On your back, knees bent, feet on the ground. Hands under chin, elbows together. Sit up, keeping arms in place, then lower back down." },
    { name: "Low Level Twist", seconds: 60, motion: "low-level-twist",
      notes: "On your back, legs straight and 6 inches off the ground. Scissor legs, crossing over and under." },
    squatJumps,
    { name: "Supermans", seconds: 60,
      notes: "Face down, arms reaching overhead, legs straight back. Raise legs, arms and torso into a bow shape. Hold 2 seconds at the top, lower, repeat." },
  ],
};
