import type {ReligionId} from '../types/chess';
import michaelIntroImg from '../assets/images/mascot_michael_tommy_intro_1797898894514.jpg';
import michaelPointImg from '../assets/images/mascot_michael_pointing_board_1797898895168.jpg';
import sageReviewImg from '../assets/images/mascot_sage_tommy_review_1797898894013.jpg';
import tommyAhaImg from '../assets/images/mascot_tommy_aha_moment_1797898894419.jpg';

export type MentorVoiceName = 'Charon' | 'Fenrir' | 'Kore' | 'Zephyr' | 'Puck';

export interface MentorMascotProfile {
  religion: ReligionId;
  mentorName: string;
  mentorRole: string;
  settingLabel: string;
  ttsVoice: MentorVoiceName;
  ttsStyle: string;
  accentHex: string;
  introImage: string;
  pointImage: string;
  ahaImage: string;
  openingGreeting: string;
}

export const MENTOR_MASCOTS: Record<ReligionId, MentorMascotProfile> = {
  christian: {
    religion: 'christian',
    mentorName: 'Archangel Michael',
    mentorRole: 'Guardian Mentor',
    settingLabel: 'Sunlit Cathedral Study',
    ttsVoice: 'Charon',
    ttsStyle: 'Warm, noble, encouraging celestial mentor speaking gently to a young student',
    accentHex: '#FACC15',
    introImage: michaelIntroImg,
    pointImage: michaelPointImg,
    ahaImage: tommyAhaImg,
    openingGreeting:
      'Pull up a chair, Tommy! Every mistake on the board is just a lesson waiting for light.',
  },
  islam: {
    religion: 'islam',
    mentorName: 'Hakim the Scholar',
    mentorRole: 'Shatranj Mentor',
    settingLabel: 'Lantern-Lit House of Wisdom',
    ttsVoice: 'Charon',
    ttsStyle: 'Warm, calm, wise storyteller guiding a curious young chess learner',
    accentHex: '#34D399',
    introImage: sageReviewImg,
    pointImage: sageReviewImg,
    ahaImage: tommyAhaImg,
    openingGreeting:
      'Welcome back, Tommy. Patience reveals the hidden paths on every square — let us review calmly together.',
  },
  judaism: {
    religion: 'judaism',
    mentorName: 'Sage Hillel',
    mentorRole: 'Wisdom Mentor',
    settingLabel: 'Candlelit Study Hall',
    ttsVoice: 'Charon',
    ttsStyle: 'Thoughtful, gentle, encouraging elder explaining ideas clearly to a child',
    accentHex: '#60A5FA',
    introImage: sageReviewImg,
    pointImage: sageReviewImg,
    ahaImage: tommyAhaImg,
    openingGreeting:
      'Shalom, Tommy! Good questions make strong players. Let us ask what the board was teaching us.',
  },
  buddhism: {
    religion: 'buddhism',
    mentorName: 'Master Bodhi',
    mentorRole: 'Mindful Mentor',
    settingLabel: 'Peaceful Lantern Library',
    ttsVoice: 'Zephyr',
    ttsStyle: 'Serene, gentle, clear teacher speaking softly and warmly to a young student',
    accentHex: '#FBBF24',
    introImage: sageReviewImg,
    pointImage: sageReviewImg,
    ahaImage: tommyAhaImg,
    openingGreeting:
      'Take a slow breath, Tommy. When we look clearly at a slip, our next move grows calm and sharp.',
  },
  hinduism: {
    religion: 'hinduism',
    mentorName: 'Acharya Vikram',
    mentorRole: 'Chaturanga Mentor',
    settingLabel: 'Golden Library Court',
    ttsVoice: 'Fenrir',
    ttsStyle: 'Warm, noble, encouraging teacher speaking clearly to an eager young learner',
    accentHex: '#FB923C',
    introImage: sageReviewImg,
    pointImage: sageReviewImg,
    ahaImage: tommyAhaImg,
    openingGreeting:
      'Ready, Tommy? Every grand position begins with noticing one small square we missed.',
  },
  sikhism: {
    religion: 'sikhism',
    mentorName: 'Bhai Sher Singh',
    mentorRole: 'Courage Mentor',
    settingLabel: 'Grand Heritage Library',
    ttsVoice: 'Fenrir',
    ttsStyle: 'Confident, kind, uplifting mentor cheering on a young chess player',
    accentHex: '#38BDF8',
    introImage: sageReviewImg,
    pointImage: sageReviewImg,
    ahaImage: tommyAhaImg,
    openingGreeting:
      'High spirits, Tommy! Brave players learn from tough moves and return even stronger.',
  },
  indigenous: {
    religion: 'indigenous',
    mentorName: 'Elder Cedar',
    mentorRole: 'Circle Mentor',
    settingLabel: 'Warm Lantern Lodge',
    ttsVoice: 'Charon',
    ttsStyle: 'Steady, patient, warm elder teaching a young friend with kindness',
    accentHex: '#4ADE80',
    introImage: sageReviewImg,
    pointImage: sageReviewImg,
    ahaImage: tommyAhaImg,
    openingGreeting:
      'Sit close, Tommy. The board remembers every step — let us walk back carefully and see the better trail.',
  },
  secular: {
    religion: 'secular',
    mentorName: 'Grandmaster Orion',
    mentorRole: 'ChessEon Mascot',
    settingLabel: 'Royal Study Library',
    ttsVoice: 'Charon',
    ttsStyle: 'Friendly, inspiring, warm chess coach chatting with a 10-year-old student',
    accentHex: '#FACC15',
    introImage: sageReviewImg,
    pointImage: sageReviewImg,
    ahaImage: tommyAhaImg,
    openingGreeting:
      'Hey Tommy! Ready to rewind your trickiest moves and spot the secret winning lines?',
  },
};

export function getMentorMascot(religion?: ReligionId): MentorMascotProfile {
  return MENTOR_MASCOTS[religion ?? 'secular'] ?? MENTOR_MASCOTS.secular;
}
