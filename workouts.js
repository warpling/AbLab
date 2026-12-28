/**
 * The workouts, in the order they appear on the home screen.
 *
 * Each exercise has a name, notes, and one of:
 *   seconds   how long it lasts
 *   goal      for exercises without a time, such as "20 reps". The timer waits until Done is pressed.
 * And if needed:
 *   switchesSides   says "Switch sides" halfway
 *   motion          the figure that demonstrates it, from figure/motions.js
 *   added           instructions that aren't on the original sheet, shown in [brackets]
 *   source          where the added instructions come from: [name, link]
 */

// Exercises that appear more than once.
const pushups = { name: "Pushups", seconds: 60, motion: "push-up", notes: "It's about quality, not quantity. Go all the way down." };
const squatJumps = {
  name: "Squat Jumps", seconds: 60, motion: "squat-jumps",
  notes: "Squat to 90 degrees, jump up explosively, land lightly and repeat. Don't pause between jumps.",
};
const scorpions = { name: "Scorpions", motion: "scorpions", notes: "Face down, arms out in a T. Swing your heel to the opposite hand." };
const ironCross = { name: "Iron Cross", motion: "iron-cross", notes: "On your back, arms out in a T. Swing your foot to the opposite hand." };
const groiners = {
  name: "Groiners", seconds: 30, motion: "groiners",
  notes: "Seated, hands on the ground behind hips, feet pointing diagonally out. Drop knees to the right, bring them up, drop to the left.",
};
const rollups = {
  name: "Rollups", seconds: 60, motion: "rollups",
  notes: "On your back. Curl knees to chest, rolling the small of your back off the ground. Extend legs back out and repeat.",
};
const bicycle = {
  name: "Bicycle", seconds: 90,
  notes: "On your back, legs bent. Crunch up, right elbow to left knee, then left elbow to right knee. Alternate.",
};
const russianTwists = {
  name: "Russian Twists",
  notes: "Seated, legs off the ground, knees bent, holding a med ball. Rotate shoulders fully side to side.",
};
const burpees = {
  name: "Burpees",
  notes: "Jump up. On landing, place hands on the ground and jump feet back to pushup position. Jump feet back to hands and jump up. Repeat.",
};
const toeTouches = {
  name: "Straight Arm Toe Touches", motion: "straight-arm-toe-touches",
  notes: "On your back, legs straight up, arms straight, holding a med ball. Reach the ball to your toes.",
};
const legLift = {
  name: "Leg Lift & Roll Up", seconds: 90, motion: "leg-lift-roll-up",
  notes: "On your back, legs straight. Raise legs off the ground, lower, then curl knees to chest, rolling your lower back off the ground. Extend legs and repeat.",
};

const bridgeHelp = {
  added: "On your back, knees bent. Raise one leg. Push through the other heel and lift your hips without arching your back. Lower slowly.",
  source: ["ACE", "https://www.acefitness.org/resources/everyone/exercise-library/145/glute-bridge-single-leg-progression/"],
};

export const workouts = [
  {
    id: "green", name: "Green", color: "#4DB370", rounds: 2,
    exercises: [
      { ...scorpions, seconds: 60 },
      { ...ironCross, seconds: 60 },
      groiners,
      { name: "Lower Body Crawl", seconds: 30,
        notes: "Face down, arms in a touchdown position. Bring right knee to right elbow, then down. Then left knee to left elbow." },
      pushups,
      { name: "Windshield Wipers", seconds: 60, motion: "windshield-wipers",
        notes: "On your back, legs together, perpendicular to the ground. Drop them side to side." },
      { name: "Single Leg Bridge", seconds: 60, switchesSides: true, motion: "single-leg-bridge",
        notes: "Hips up and down. Focus on form, not speed. 30 seconds each leg.", ...bridgeHelp },
      { name: "Supermans", seconds: 30,
        notes: "Slow and controlled. Get as high as possible and hold for 2 seconds at the top." },
      { name: "Hurdle to Plow", seconds: 60,
        notes: "Sitting, legs in a figure 4. Rock back and roll onto your upper back, switching the figure 4 at the top." },
      rollups,
    ],
  },
  {
    id: "orange", name: "Orange", color: "#F07A2B",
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
      bicycle,
      pushups,
      { name: "Flutter Kicks", seconds: 60, motion: "flutter-kicks",
        notes: "On your back, legs straight and 6 inches off the ground. Small alternating flutter kicks." },
      { ...russianTwists, seconds: 90 },
      { ...burpees, seconds: 75 },
      { ...toeTouches, seconds: 90 },
      legLift,
      { name: "Praying Sit-Ups", seconds: 90,
        notes: "On your back, knees bent, feet on the ground. Hands under chin, elbows together. Sit up, keeping arms in place, then lower back down." },
      { name: "Low Level Twist", seconds: 60, motion: "low-level-twist",
        notes: "On your back, legs straight and 6 inches off the ground. Scissor legs, crossing over and under." },
      squatJumps,
      { name: "Supermans", seconds: 60,
        notes: "Face down, arms reaching overhead, legs straight back. Raise legs, arms and torso into a bow shape. Hold 2 seconds at the top, lower, repeat." },
    ],
  },
  {
    id: "blue", name: "Blue", color: "#4F97EA",
    exercises: [
      { ...russianTwists, seconds: 120 },
      { ...toeTouches, seconds: 120 },
      { name: "Mountain Climbers", seconds: 60,
        notes: "In pushup position, one foot forward, the other straight back. Jump feet to switch. Keep moving." },
      { name: "Reverse Med Ball Throw", seconds: 60, notes: "Standing, against a wall or to a partner.",
        added: "Stand with your back to the wall or partner. Throw the ball back over your shoulders, fetch it and repeat.",
        source: ["Exercise.com", "https://exercise.com/exercises/medicine-ball-reverse-throw"] },
      { name: "Single Leg Pop Downs", seconds: 90, switchesSides: true, notes: "45 seconds each leg.",
        added: "Best guess: stand tall on your toes, arms overhead. Snap your arms down and drop quickly onto one bent leg, chest up. Balance, reset and repeat.",
        source: ["The Prehab Guys", "https://theprehabguys.com/vimeo-video/single-leg-snap-down-2/"] },
      legLift,
      { ...scorpions, seconds: 30 },
      { ...ironCross, seconds: 30 },
      pushups,
      { name: "Cross-Legged Crunches", seconds: 60, switchesSides: true,
        notes: "Sit cross-legged, then lie back. Crunch shoulders and upper back upward, lower and repeat. Switch which leg is on top after 30 seconds." },
      { name: "Depth Squats", seconds: 60, notes: "Use a med ball.",
        added: "Hold the ball at your chest, feet slightly wider than your shoulders. Chest up, heels down. Squat as deep as you can control, then stand.",
        source: ["Human Kinetics", "https://us.humankinetics.com/blogs/excerpt/how-to-do-a-goblet-squat"] },
      bicycle,
      { name: "Single Leg Bridge", seconds: 120, switchesSides: true, motion: "single-leg-bridge", notes: "60 seconds each leg.", ...bridgeHelp },
      groiners,
      { ...burpees, seconds: 90 },
      { name: "Seated Around the World", seconds: 120, switchesSides: true, motion: "seated-around-the-world",
        notes: "Seated, legs straight, arms straight, holding a med ball. Circle it overhead, out over your toes and back up. 60 seconds each way." },
      rollups,
      pushups,
    ],
  },
];
