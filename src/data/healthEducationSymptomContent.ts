import type { RichHealthEducation } from './healthEducationRichContent';

const U = (id: string, w = 900) =>
  `https://images.unsplash.com/photo-${id}?w=${w}&q=85&auto=format&fit=crop`;

const IMG = {
  stretch: '1544367567-0f2fcb009e0b',
  back: '1599901860904-17e6ed7083a0',
  physio: '1571019613454-1cb2f99b2d8b',
  run: '1517836357463-d25dfeac3438',
  mobility: '1518611012118-696072aa5798',
  calm: '1545389336-cf090694435e',
  brain: '1559757148-5c350d0d3c56',
  clinic: '1576091160399-112ba8d25d1d',
  gym: '1571019614242-c5c5dee9f50b',
  food: '1546069901-ba9599a7e63c',
};

/**
 * Everyday aches, pains and body symptoms people search for — written in plain English,
 * with what helps at home and when to get checked. General information, not a diagnosis.
 */
export const HEALTH_EDUCATION_SYMPTOMS: Record<string, RichHealthEducation> = {
  'stress-muscle-tension': {
    heroImageUrl: U(IMG.calm),
    heroIcon: 'body-outline',
    accentColor: '#8B42A3',
    intro:
      'When you are stressed, your body braces as if for a threat. The muscles across your neck, shoulders and upper back (especially the trapezius) tighten and stay switched on, breathing gets shallow and high in the chest, and you hold that posture for hours. The result is the familiar band of tightness, knots and aching that can last for days. The good news: the cycle can be broken, and you can do a lot of what a massage does yourself.',
    keyTakeaways: [
      'Stress keeps the neck and shoulder muscles contracted, cutting blood flow and creating knots',
      'Heat, self-massage, gentle movement and slow breathing switch the "brace" response off',
      'Little and often beats one big fix: 2-minute resets through the day prevent the build-up',
      'A regular professional massage or physio is a good tool, but daily habits stop it coming back',
    ],
    sections: [
      {
        title: 'Why stress makes your neck and shoulders so tight',
        imageUrl: U(IMG.back, 800),
        cards: [
          { icon: 'flash-outline', title: 'The brace response', body: 'Stress hormones prime your muscles to act. Shoulders rise towards the ears and the upper trapezius and levator scapulae stay contracted, often without you noticing.' },
          { icon: 'pulse-outline', title: 'Shallow breathing', body: 'Under stress you breathe with the neck and shoulder muscles instead of the diaphragm. Thousands of breaths a day make those small muscles work overtime.' },
          { icon: 'desktop-outline', title: 'Posture adds load', body: 'Leaning towards a screen or phone puts extra weight through the neck. Combined with stress, the muscles never get a chance to relax.' },
          { icon: 'sync-outline', title: 'The pain cycle', body: 'Tight muscles hurt, pain adds stress, stress tightens the muscles further. Breaking any link in the chain helps the whole thing settle.' },
        ],
      },
      {
        title: 'What helps right now (10 minutes)',
        intro: 'Try these when you feel it building, not only when you are already in agony.',
        cards: [
          { icon: 'flame-outline', title: 'Heat first', body: 'A warm shower aimed at the neck or a heat pack for 15 to 20 minutes relaxes muscle and makes massage and stretching work better.' },
          { icon: 'hand-left-outline', title: 'Self-massage with a ball', body: 'Put a tennis or massage ball between your upper back and a wall. Lean in and roll slowly over tight spots, pausing 20 to 30 seconds on each knot while you breathe out. Keep it to a "good ache", not sharp pain.' },
          { icon: 'body-outline', title: 'Three key stretches', body: 'Ear to shoulder (30s each side), chin to armpit for the levator scapulae (30s each side), and a doorway chest stretch (30s). Breathe slowly; never force.' },
          { icon: 'leaf-outline', title: 'Breathe low and slow', body: 'Hand on your belly, breathe in for 4 through the nose, out for 6. Let your shoulders drop on every out-breath. Five minutes calms the stress response.' },
        ],
      },
      {
        title: 'Stop it building up (daily habits)',
        cards: [
          { icon: 'time-outline', title: '2-minute resets', body: 'Every hour: roll your shoulders back 10 times, squeeze your shoulder blades together, and drop your shoulders away from your ears. Set a reminder if you need to.' },
          { icon: 'barbell-outline', title: 'Strengthen the support', body: 'Rows, band pull-aparts and wall angels 2 to 3 times a week strengthen the upper back so the neck muscles do less of the work.' },
          { icon: 'walk-outline', title: 'Move to de-stress', body: 'A 20 to 30 minute walk or run burns off stress hormones and loosens the whole upper body. Many people find it works as well as massage.' },
          { icon: 'bed-outline', title: 'Sleep set-up', body: 'One supportive pillow that keeps your neck level with your spine. Avoid sleeping on your front with your head twisted.' },
        ],
      },
      {
        title: 'Professional help that works',
        cards: [
          { icon: 'hand-left-outline', title: 'Massage', body: 'Sports or deep-tissue massage gives real relief. Booking regularly before it gets bad (e.g. every 3 to 4 weeks) is usually better than emergency visits.' },
          { icon: 'medical-outline', title: 'Physiotherapy', body: 'A physio can find the muscles that are overworking, teach you targeted exercises and use hands-on treatment. You can often self-refer on the NHS.' },
          { icon: 'chatbubbles-outline', title: 'Tackle the stress itself', body: 'If stress is constant, talking therapies (CBT), mindfulness and your GP can help. Less stress means less tension.' },
        ],
      },
      {
        title: 'When to get checked',
        cards: [
          { icon: 'alert-circle-outline', title: 'See your GP if', body: 'The pain lasts more than a few weeks, keeps coming back, wakes you at night, or you also have pins and needles, numbness or weakness in your arms or hands.' },
          { icon: 'call-outline', title: 'Call 999 if', body: 'Neck or upper back pain comes with chest pain, breathlessness, sweating or pain spreading to the jaw or left arm, or with a high fever, stiff neck and a rash.' },
        ],
      },
    ],
    tips: [
      { title: 'Notice your shoulders', body: 'Each time you check your phone, ask "are my shoulders up?" and let them drop. That habit alone reduces the load.' },
      { title: 'Warm before you stretch', body: 'Stretching cold, knotted muscle can make them guard more. Heat or a short walk first.' },
    ],
    relatedModuleIds: ['self-massage-release', 'tension-release', 'neck-pain', 'breathing', 'progressive-relax', 'stress-assessment'],
  },

  'tension-headache': {
    heroImageUrl: U(IMG.calm),
    heroIcon: 'medical-outline',
    accentColor: '#5B6CD8',
    intro:
      'Tension headaches are the most common type of headache: a dull, tight pressure like a band around the forehead, temples or the back of the head. They are often linked to stress, tight neck and shoulder muscles, poor sleep, dehydration and long screen time.',
    keyTakeaways: [
      'Feels like pressure or a tight band, usually on both sides, not throbbing',
      'Often triggered by stress, tight neck muscles, skipped meals, dehydration and eye strain',
      'Painkillers help short term, but using them on 10+ days a month can cause rebound headaches',
      'Regular sleep, water, movement and neck care cut how often they happen',
    ],
    sections: [
      {
        title: 'Common triggers',
        cards: [
          { icon: 'body-outline', title: 'Neck and shoulder tension', body: 'Tight muscles at the base of the skull refer pain up into the head. Easing the neck often eases the headache.' },
          { icon: 'water-outline', title: 'Dehydration and missed meals', body: 'Even mild dehydration or long gaps between meals can trigger a headache.' },
          { icon: 'desktop-outline', title: 'Screens and eye strain', body: 'Hours of close focus tire the eye muscles. Follow 20-20-20: every 20 minutes look 20 feet away for 20 seconds.' },
          { icon: 'moon-outline', title: 'Poor or irregular sleep', body: 'Too little sleep, or lying in much later than usual, are both common triggers.' },
        ],
      },
      {
        title: 'What helps',
        cards: [
          { icon: 'water-outline', title: 'Water and a snack', body: 'Drink a large glass of water and eat something if you have skipped a meal.' },
          { icon: 'hand-left-outline', title: 'Massage the base of the skull', body: 'Press fingertips into the muscles under the back of your skull and make slow circles for 1 to 2 minutes. Add gentle neck stretches.' },
          { icon: 'flame-outline', title: 'Heat or cold', body: 'A warm pack on the neck or a cool flannel on the forehead. Use whichever feels better.' },
          { icon: 'medkit-outline', title: 'Simple painkillers', body: 'Paracetamol or ibuprofen can help. Follow the pack dose and avoid using them on more than a few days a week.' },
        ],
      },
      {
        title: 'When to get help',
        cards: [
          { icon: 'alert-circle-outline', title: 'See your GP if', body: 'Headaches are frequent, getting worse, or painkillers are not helping, or you need them most days.' },
          { icon: 'call-outline', title: 'Call 999 if', body: 'A sudden, severe "worst ever" headache; headache after a head injury; or headache with confusion, weakness, slurred speech, fever with a stiff neck or rash, or loss of vision.' },
        ],
      },
    ],
    tips: [{ title: 'Keep a headache diary', body: 'Note time, sleep, food, water and stress. Patterns show up within a couple of weeks.' }],
    relatedModuleIds: ['stress-muscle-tension', 'neck-pain', 'screen-time', 'sleep-hygiene', 'hydration-tracker'],
  },

  'shoulder-pain': {
    heroImageUrl: U(IMG.physio),
    heroIcon: 'body-outline',
    accentColor: '#2980B9',
    intro:
      'Shoulder pain is very common and usually comes from the muscles and tendons around the joint (the rotator cuff), often after overuse, lifting, sport or long periods at a desk. Most cases improve within a few weeks with the right movement and load.',
    keyTakeaways: [
      'Most shoulder pain is from irritated tendons and muscles, not serious damage',
      'Keep it moving gently: resting it completely can make it stiffer',
      'Strengthening the rotator cuff and upper back is the long-term fix',
      'Pain that spreads to the chest or jaw is an emergency, not a shoulder problem',
    ],
    sections: [
      {
        title: 'Common causes',
        cards: [
          { icon: 'barbell-outline', title: 'Rotator cuff irritation', body: 'Overhead work, throwing sports or a sudden increase in gym training can irritate the tendons. Pain is often worse lifting the arm out to the side.' },
          { icon: 'desktop-outline', title: 'Posture and tension', body: 'Rounded shoulders and stress tension make the joint work at a poor angle.' },
          { icon: 'snow-outline', title: 'Frozen shoulder', body: 'Gradual pain then marked stiffness, more common between 40 and 60 and in people with diabetes. Needs a GP or physio assessment.' },
        ],
      },
      {
        title: 'What helps',
        cards: [
          { icon: 'sync-outline', title: 'Gentle movement', body: 'Pendulum swings (lean forward, let the arm hang and circle it) for 1 minute, a few times a day.' },
          { icon: 'fitness-outline', title: 'Rotator cuff exercises', body: 'With a resistance band, elbow tucked to your side: rotate the forearm outwards and inwards. 2 to 3 sets of 12, a little discomfort is fine.' },
          { icon: 'snow-outline', title: 'Ice or heat', body: 'Ice for 15 minutes in the first 48 hours after a strain, then heat to loosen it.' },
          { icon: 'bed-outline', title: 'Sleeping position', body: 'Sleep on your back or the other side with a pillow hugged in front to support the sore arm.' },
        ],
      },
      {
        title: 'When to get help',
        cards: [
          { icon: 'alert-circle-outline', title: 'See a GP or physio if', body: 'It has not improved after 2 weeks, you cannot lift your arm, it wakes you every night, or it started after a fall.' },
          { icon: 'call-outline', title: 'Call 999 if', body: 'Left shoulder or arm pain comes with chest pain, breathlessness, sweating or feeling sick, or the shoulder looks deformed after an injury.' },
        ],
      },
    ],
    relatedModuleIds: ['stress-muscle-tension', 'upper-back-pain', 'rehab-exercises', 'workplace-ergonomics'],
  },

  'upper-back-pain': {
    heroImageUrl: U(IMG.back),
    heroIcon: 'body-outline',
    accentColor: '#8B42A3',
    intro:
      'Pain between or around the shoulder blades is usually muscular: long hours sitting, looking down at a phone, carrying bags on one side, or stress tension. The upper back is built to be strong and mobile, so movement and strengthening are the best treatment.',
    keyTakeaways: [
      'Usually muscle tightness or strain from posture, sitting or stress',
      'Movement, heat and self-massage ease it within days',
      'Strengthening the muscles between the shoulder blades stops it returning',
      'Upper back pain with chest pain or breathlessness needs urgent help',
    ],
    sections: [
      {
        title: 'Ease it',
        cards: [
          { icon: 'hand-left-outline', title: 'Ball against the wall', body: 'Roll a tennis ball either side of the spine (not on the bone) for 2 to 3 minutes.' },
          { icon: 'body-outline', title: 'Thoracic opener', body: 'Lie on your back over a rolled towel placed across your upper back, arms overhead, for 1 to 2 minutes of slow breathing.' },
          { icon: 'sync-outline', title: 'Open books', body: 'Lie on your side, knees bent, arms out in front. Open the top arm across to the other side, following it with your eyes. 10 each side.' },
        ],
      },
      {
        title: 'Strengthen it',
        cards: [
          { icon: 'barbell-outline', title: 'Rows and pull-aparts', body: 'Band rows and band pull-aparts, 3 sets of 15, three times a week.' },
          { icon: 'fitness-outline', title: 'Wall angels', body: 'Back against a wall, slide your arms up and down like a snow angel, keeping contact with the wall. 2 sets of 10.' },
          { icon: 'desktop-outline', title: 'Desk set-up', body: 'Screen at eye level, elbows at 90°, feet flat. Stand or walk for a few minutes every 30 to 45 minutes.' },
        ],
      },
      {
        title: 'When to get help',
        cards: [
          { icon: 'alert-circle-outline', title: 'See your GP if', body: 'The pain is constant and not linked to movement, you feel generally unwell, lose weight without trying, or it lasts more than a few weeks.' },
          { icon: 'call-outline', title: 'Call 999 if', body: 'It comes with chest pain, breathlessness, or a sudden tearing pain through to the back.' },
        ],
      },
    ],
    relatedModuleIds: ['stress-muscle-tension', 'self-massage-release', 'workplace-ergonomics', 'back-pain'],
  },

  'hip-pain': {
    heroImageUrl: U(IMG.mobility),
    heroIcon: 'walk-outline',
    accentColor: '#E67E22',
    intro:
      'Hip pain can be felt in the groin, the outside of the hip or the buttock, and each points to different causes. Outer hip pain is very often tendon irritation (gluteal tendinopathy), groin pain can come from the joint itself, and buttock pain often comes from the lower back.',
    keyTakeaways: [
      'Where it hurts gives clues: groin (joint), outer hip (tendons), buttock (back or muscles)',
      'Strong glutes are the best protection for the hips',
      'Avoid sitting cross-legged or sleeping on the sore side if outer-hip pain',
      'Sudden severe pain after a fall, especially in older adults, needs urgent assessment',
    ],
    sections: [
      {
        title: 'Common causes',
        cards: [
          { icon: 'walk-outline', title: 'Outer hip (gluteal tendinopathy)', body: 'Pain lying on that side, climbing stairs or standing on one leg. Common in runners and people over 40.' },
          { icon: 'body-outline', title: 'Groin (hip joint)', body: 'Stiffness putting socks on or getting out of a car can be early hip osteoarthritis. Exercise is still the main treatment.' },
          { icon: 'git-branch-outline', title: 'Buttock or down the leg', body: 'Often referred from the lower back or a trapped nerve (sciatica).' },
        ],
      },
      {
        title: 'What helps',
        cards: [
          { icon: 'fitness-outline', title: 'Glute strength', body: 'Glute bridges, side-lying leg raises and sit-to-stands, 2 to 3 sets of 10 to 15, most days.' },
          { icon: 'body-outline', title: 'Gentle mobility', body: 'Knee-to-chest, figure-4 stretch and hip flexor stretch for 30 seconds each.' },
          { icon: 'bed-outline', title: 'Sleep and sitting', body: 'Pillow between your knees at night. Avoid low chairs and crossing your legs.' },
          { icon: 'walk-outline', title: 'Stay active', body: 'Walking, swimming and cycling keep hips healthy. Reduce, rather than stop, activities that flare it.' },
        ],
      },
      {
        title: 'When to get help',
        cards: [
          { icon: 'alert-circle-outline', title: 'See a GP or physio if', body: 'Pain lasts more than 2 weeks, you are limping, or stiffness is getting worse.' },
          { icon: 'call-outline', title: 'Urgent care if', body: 'You cannot bear weight after a fall, the leg looks shortened or turned out, or the hip is hot and swollen with a fever.' },
        ],
      },
    ],
    relatedModuleIds: ['sciatica', 'joint-pain-arthritis', 'back-pain', 'senior-fitness'],
  },

  'knee-pain': {
    heroImageUrl: U(IMG.run),
    heroIcon: 'walk-outline',
    accentColor: '#E67E22',
    intro:
      'Knee pain is one of the most common joint complaints. At the front of the knee it is often from overload (runner\'s knee), on the inside or outside it can be a ligament or meniscus, and gradual stiffness over years is usually osteoarthritis. Most knee pain improves with the right strengthening.',
    keyTakeaways: [
      'Strong thighs and hips take load off the knee',
      'Adjust, don\'t stop: reduce the activities that flare it and keep moving',
      'Swelling straight after a twist or a "pop" needs assessment',
      'Weight loss of even 5% noticeably reduces arthritic knee pain',
    ],
    sections: [
      {
        title: 'What helps',
        cards: [
          { icon: 'fitness-outline', title: 'Strengthen', body: 'Straight-leg raises, wall sits (30s), step-ups and glute bridges, 3 times a week.' },
          { icon: 'snow-outline', title: 'Settle a flare', body: 'Ice 15 minutes, elevate, and use a compression sleeve after activity.' },
          { icon: 'walk-outline', title: 'Smart activity', body: 'Swap some running for cycling or swimming while it settles. Build back by 10% a week.' },
          { icon: 'footsteps-outline', title: 'Footwear', body: 'Supportive, cushioned shoes. Replace running shoes every 500 to 800 km.' },
        ],
      },
      {
        title: 'When to get help',
        cards: [
          { icon: 'alert-circle-outline', title: 'See a GP or physio if', body: 'The knee locks, gives way, stays swollen, or pain lasts more than 2 to 3 weeks.' },
          { icon: 'call-outline', title: 'Urgent care if', body: 'You cannot bear weight after an injury, the knee looks deformed, or it is hot, red and swollen with a fever.' },
        ],
      },
    ],
    relatedModuleIds: ['runner-knee', 'acl-injury', 'joint-pain-arthritis', 'arthritis-exercises'],
  },

  'leg-cramps': {
    heroImageUrl: U(IMG.stretch),
    heroIcon: 'flash-outline',
    accentColor: '#16A085',
    intro:
      'Leg cramps are sudden, painful tightening of a muscle, usually the calf, often at night. They are very common, especially with age, pregnancy, after exercise or with some medicines. They are usually harmless.',
    keyTakeaways: [
      'Stretch the muscle the moment it cramps: pull your toes towards you',
      'A calf stretch before bed reduces night cramps for many people',
      'Stay hydrated, especially after exercise or in hot weather',
      'One swollen, hot, painful calf is not a cramp: get it checked the same day',
    ],
    sections: [
      {
        title: 'Stop a cramp',
        cards: [
          { icon: 'body-outline', title: 'Stretch it out', body: 'Straighten your leg and pull your toes towards your shin, or stand and put weight on the leg.' },
          { icon: 'hand-left-outline', title: 'Massage', body: 'Rub the muscle firmly once the worst passes. Heat afterwards eases the soreness.' },
        ],
      },
      {
        title: 'Prevent them',
        cards: [
          { icon: 'body-outline', title: 'Bedtime calf stretch', body: 'Lean against a wall with one leg back, heel down, 30 seconds each side, 3 times.' },
          { icon: 'water-outline', title: 'Fluids', body: 'Drink regularly through the day. Limit alcohol and caffeine in the evening.' },
          { icon: 'bed-outline', title: 'Loose bedding', body: 'Tight sheets push your toes down and shorten the calf all night.' },
        ],
      },
      {
        title: 'When to get help',
        cards: [
          { icon: 'alert-circle-outline', title: 'See your GP if', body: 'Cramps are frequent and disturb your sleep, last a long time, or started with a new medicine.' },
          { icon: 'call-outline', title: 'Same-day care if', body: 'One calf is swollen, warm, red or tender (possible blood clot), especially after a long journey, surgery or pregnancy. Call 999 if you are also breathless.' },
        ],
      },
    ],
    relatedModuleIds: ['hydration-tracker', 'stretching', 'muscle-soreness'],
  },

  'shin-splints': {
    heroImageUrl: U(IMG.run),
    heroIcon: 'walk-outline',
    accentColor: '#D35400',
    intro:
      'Shin splints is pain along the inner edge of the shin bone, usually from doing too much running or jumping too soon. It settles with a short reduction in load and a gradual return.',
    keyTakeaways: [
      'Caused by load rising faster than the bone and muscles can adapt',
      'Cut back, cross-train, then build up by about 10% a week',
      'Strong calves and hips protect the shins',
      'Pain on one small spot that hurts at rest may be a stress fracture: get it checked',
    ],
    sections: [
      {
        title: 'What helps',
        cards: [
          { icon: 'bicycle-outline', title: 'Cross-train', body: 'Swim, cycle or use a cross-trainer for 1 to 3 weeks while the pain settles.' },
          { icon: 'fitness-outline', title: 'Calf raises', body: 'Build up to 3 sets of 15 single-leg calf raises, slow on the way down.' },
          { icon: 'snow-outline', title: 'Ice after activity', body: '15 minutes of ice on the sore area after exercise.' },
          { icon: 'footsteps-outline', title: 'Surfaces and shoes', body: 'Run on softer surfaces and check your shoes are not worn out.' },
        ],
      },
      {
        title: 'When to get help',
        cards: [
          { icon: 'alert-circle-outline', title: 'See a GP or physio if', body: 'Pain is in one spot, hurts at rest or at night, or does not improve after 2 to 3 weeks of reduced running.' },
        ],
      },
    ],
    relatedModuleIds: ['walking-running', 'sports-injuries', 'knee-pain'],
  },

  'ankle-sprain': {
    heroImageUrl: U(IMG.physio),
    heroIcon: 'bandage-outline',
    accentColor: '#2980B9',
    intro:
      'A sprained ankle happens when the ligaments are stretched or torn, usually by rolling the foot inwards. Most sprains heal well in 2 to 6 weeks, and early gentle movement and balance work give the best recovery.',
    keyTakeaways: [
      'First 48 hours: protect, rest, ice, compress and elevate',
      'Start moving and walking as soon as pain allows',
      'Balance training prevents the ankle giving way again',
      'If you cannot take 4 steps, or the bone is tender, get an X-ray',
    ],
    sections: [
      {
        title: 'First 2 days',
        cards: [
          { icon: 'snow-outline', title: 'Ice and elevate', body: 'Ice 15 to 20 minutes every 2 to 3 hours. Keep the foot raised above your hip when resting.' },
          { icon: 'bandage-outline', title: 'Support', body: 'A compression bandage or brace for comfort. Remove it at night.' },
        ],
      },
      {
        title: 'Getting back to normal',
        cards: [
          { icon: 'sync-outline', title: 'Ankle circles and alphabet', body: 'Trace the alphabet with your big toe, 2 to 3 times a day.' },
          { icon: 'walk-outline', title: 'Walk normally', body: 'Aim for a normal heel-to-toe walk as soon as you can.' },
          { icon: 'git-branch-outline', title: 'Balance', body: 'Stand on the injured leg for 30 seconds, then with eyes closed, then on a cushion. Daily for 6 weeks.' },
        ],
      },
      {
        title: 'When to get help',
        cards: [
          { icon: 'alert-circle-outline', title: 'Get an X-ray (urgent care or A&E) if', body: 'You cannot take 4 steps, the bony knobs of the ankle are tender, the foot is numb, or it looks deformed.' },
        ],
      },
    ],
    relatedModuleIds: ['sports-injuries', 'rehab-exercises', 'first-aid'],
  },

  'wrist-pain': {
    heroImageUrl: U(IMG.physio),
    heroIcon: 'hand-left-outline',
    accentColor: '#16A085',
    intro:
      'Wrist and hand pain is often from repetitive strain: typing, phone use, lifting or gripping. Carpal tunnel syndrome (tingling and numbness in the thumb and first fingers, often at night) is also common.',
    keyTakeaways: [
      'Regular breaks and a neutral wrist position reduce strain',
      'Night-time tingling in the thumb and fingers suggests carpal tunnel',
      'A wrist splint at night often helps carpal tunnel',
      'A fall onto an outstretched hand with pain at the base of the thumb needs an X-ray',
    ],
    sections: [
      {
        title: 'What helps',
        cards: [
          { icon: 'desktop-outline', title: 'Neutral wrists', body: 'Keep wrists straight when typing. Bring the keyboard close and the chair height right.' },
          { icon: 'time-outline', title: 'Micro-breaks', body: 'Every 30 minutes, shake out your hands and do gentle wrist circles.' },
          { icon: 'body-outline', title: 'Stretches', body: 'Prayer stretch and reverse prayer stretch, 20 seconds each, a few times a day.' },
          { icon: 'moon-outline', title: 'Night splint', body: 'For carpal tunnel, a wrist splint keeping the wrist straight overnight often eases symptoms.' },
        ],
      },
      {
        title: 'When to get help',
        cards: [
          { icon: 'alert-circle-outline', title: 'See your GP if', body: 'Numbness or tingling is constant, your grip is weak, or pain lasts more than a few weeks.' },
          { icon: 'call-outline', title: 'Urgent care if', body: 'Pain and swelling after a fall, especially at the base of the thumb, or the wrist looks deformed.' },
        ],
      },
    ],
    relatedModuleIds: ['workplace-ergonomics', 'tennis-elbow', 'joint-pain-arthritis'],
  },

  'jaw-pain': {
    heroImageUrl: U(IMG.calm),
    heroIcon: 'happy-outline',
    accentColor: '#8B42A3',
    intro:
      'Jaw pain, clicking and headaches around the temples are often from the jaw joint and chewing muscles (TMD). Clenching or grinding your teeth, often during stress or sleep, is a very common cause and links closely with neck and shoulder tension.',
    keyTakeaways: [
      'Stress clenching and night grinding overload the jaw muscles',
      '"Lips together, teeth apart, tongue on the roof of the mouth" is the resting position',
      'Soft foods, warmth and gentle massage settle a flare',
      'A dentist can fit a night guard if you grind',
    ],
    sections: [
      {
        title: 'What helps',
        cards: [
          { icon: 'happy-outline', title: 'Rest position', body: 'Check through the day: teeth apart, jaw loose, tongue resting behind the top teeth.' },
          { icon: 'hand-left-outline', title: 'Massage', body: 'Circle your fingertips over the cheek muscle (masseter) and temples for 1 to 2 minutes.' },
          { icon: 'flame-outline', title: 'Warmth', body: 'A warm flannel on the jaw for 10 minutes relaxes the muscles.' },
          { icon: 'nutrition-outline', title: 'Go easy on chewing', body: 'Avoid chewing gum and very chewy food while it settles.' },
        ],
      },
      {
        title: 'When to get help',
        cards: [
          { icon: 'alert-circle-outline', title: 'See a dentist or GP if', body: 'It lasts more than 2 weeks, your jaw locks, or you wake with jaw pain or worn teeth.' },
          { icon: 'call-outline', title: 'Call 999 if', body: 'Jaw pain comes with chest pain, breathlessness or sweating.' },
        ],
      },
    ],
    relatedModuleIds: ['stress-muscle-tension', 'tension-headache', 'tension-release'],
  },

  'muscle-soreness': {
    heroImageUrl: U(IMG.gym),
    heroIcon: 'barbell-outline',
    accentColor: '#E67E22',
    intro:
      'Sore muscles a day or two after exercise (DOMS) and muscle "knots" are normal parts of an active life. They are not damage that needs rest; gentle movement, warmth and sleep clear them fastest.',
    keyTakeaways: [
      'Soreness peaks 24 to 72 hours after new or harder exercise',
      'Light movement clears it faster than complete rest',
      'Foam rolling and massage reduce soreness and feel good',
      'Dark urine with severe pain and weakness after extreme exercise needs urgent care',
    ],
    sections: [
      {
        title: 'Recover faster',
        cards: [
          { icon: 'walk-outline', title: 'Active recovery', body: 'An easy walk, swim or cycle for 20 to 30 minutes increases blood flow.' },
          { icon: 'hand-left-outline', title: 'Foam roll or massage', body: 'Roll each sore area slowly for 60 to 90 seconds. Pause on tender spots.' },
          { icon: 'nutrition-outline', title: 'Protein and fluids', body: 'A protein-rich meal or snack and water after training support repair.' },
          { icon: 'bed-outline', title: 'Sleep', body: '7 to 9 hours. Most muscle repair happens overnight.' },
        ],
      },
      {
        title: 'When to get help',
        cards: [
          { icon: 'call-outline', title: 'Urgent care if', body: 'Severe muscle pain and weakness with dark, cola-coloured urine after very hard exercise, or swelling that keeps increasing.' },
        ],
      },
    ],
    relatedModuleIds: ['stretching', 'self-massage-release', 'body-metrics', 'protein-calculator'],
  },

  'brain-fog': {
    heroImageUrl: U(IMG.brain),
    heroIcon: 'bulb-outline',
    accentColor: '#5B6CD8',
    intro:
      'Brain fog means feeling slow, forgetful or unable to focus. It is a symptom, not a diagnosis, and is most often linked to poor sleep, stress, low activity, dehydration, hormone changes or illness, including after COVID. The basics make a big difference.',
    keyTakeaways: [
      'Sleep, movement, water and regular meals are the biggest levers',
      'Stress and multitasking drain focus: single-task in short blocks',
      'Brain games and learning keep you sharp, but they work best with the basics in place',
      'Sudden confusion, or memory problems getting steadily worse, need a GP assessment',
    ],
    sections: [
      {
        title: 'What helps',
        cards: [
          { icon: 'moon-outline', title: 'Protect your sleep', body: 'Same wake time every day, a dark cool room, and screens off 30 to 60 minutes before bed.' },
          { icon: 'walk-outline', title: 'Move', body: 'A 10 minute brisk walk improves focus for the next couple of hours.' },
          { icon: 'time-outline', title: 'Focus blocks', body: 'Work for 25 minutes on one thing, then a 5 minute break (Pomodoro).' },
          { icon: 'game-controller-outline', title: 'Train it', body: 'Short daily sessions of the brain games in the Fitness Hub challenge memory, attention and speed.' },
        ],
      },
      {
        title: 'When to get help',
        cards: [
          { icon: 'alert-circle-outline', title: 'See your GP if', body: 'It lasts more than a few weeks, is getting worse, or comes with tiredness, low mood, weight change or other symptoms. Simple blood tests can rule out common causes.' },
          { icon: 'call-outline', title: 'Call 999 if', body: 'Sudden confusion, slurred speech, face drooping or arm weakness (possible stroke).' },
        ],
      },
    ],
    relatedModuleIds: ['memory-match', 'focus-training', 'sleep-hygiene', 'long-covid', 'brain-model'],
  },
};
