export type SparkMood =
  | 'greeting'
  | 'curious'
  | 'listening'
  | 'syncing'
  | 'impressed'
  | 'reading'
  | 'nodding'
  | 'supportive'
  | 'error_gentle'
  | 'sleepy'
  | 'celebrating'
  | 'launching';

export type SparkStageIndex = 0 | 1 | 2 | 3 | 4 | 5;

/**
 * Layer 1 morphing backdrop aura geometries in `viewBox="0 0 280 280"`:
 * 0: Greeting organic blob
 * 1: Act 1 rounded hex-tech frame (GitHub & coding profiles)
 * 2: Act 2 folded document silhouette (Resume / Learning)
 * 3: Act 3 faceted gem frame (Interests, skills & portfolio)
 * 4: Act 4 16:9 rounded cinema frame (Intro video)
 * 5: Act 5 8-point achievement star (Events, voting & launch)
 */
export const AURA_PATHS: Record<SparkStageIndex, string> = {
  0: 'M 140 24 C 194 24 244 58 252 114 C 260 170 226 236 168 250 C 110 264 42 232 28 174 C 14 116 56 46 112 28 C 122 25 131 24 140 24 Z',
  1: 'M 126 36 Q 140 28 154 36 L 223 76 Q 237 84 237 100 L 237 180 Q 237 196 223 204 L 154 244 Q 140 252 126 244 L 57 204 Q 43 196 43 180 L 43 100 Q 43 84 57 76 Z',
  2: 'M 70 34 L 184 34 L 228 78 L 228 228 Q 228 246 210 246 L 70 246 Q 52 246 52 228 L 52 52 Q 52 34 70 34 Z',
  3: 'M 96 36 L 184 36 L 242 94 L 242 162 L 140 250 L 38 162 L 38 94 Z',
  4: 'M 40 68 L 240 68 Q 262 68 262 90 L 262 190 Q 262 212 240 212 L 40 212 Q 18 212 18 190 L 18 90 Q 18 68 40 68 Z',
  5: 'M 140 24 L 172 62 L 222 58 L 218 108 L 256 140 L 218 172 L 222 222 L 172 218 L 140 256 L 108 218 L 58 222 L 62 172 L 24 140 L 62 108 L 58 58 L 108 62 Z',
};

/**
 * Layer 5 morphing expression paths inside `#mascot-visor` (`viewBox="0 0 280 280"`).
 */
export const MOUTH_PATHS: Record<SparkMood, string> = {
  greeting: 'M 124 149 Q 140 162 156 149',
  curious: 'M 127 152 Q 141 156 154 147',
  listening: 'M 129 151 Q 140 158 151 151',
  syncing: 'M 125 152 Q 133 147 140 152 T 155 152',
  impressed:
    'M 140 144 C 146 144 149 148 149 153 C 149 158 146 161 140 161 C 134 161 131 158 131 153 C 131 148 134 144 140 144 Z',
  reading: 'M 128 152 Q 140 153 152 152',
  nodding: 'M 124 148 Q 140 163 156 148',
  supportive: 'M 127 150 Q 140 158 153 149',
  error_gentle: 'M 126 154 Q 133 149 140 154 Q 147 159 154 152',
  sleepy: 'M 132 153 Q 140 155 148 153',
  celebrating: 'M 120 146 Q 140 166 160 146',
  launching: 'M 122 146 Q 140 165 158 146',
};

/**
 * Layer 7 contextual prop paths in a 24x24 local coordinate box inside `#mascot-prop-slot`:
 * 0: Spark star
 * 1: GitHub octo-mark
 * 2: PDF document
 * 3: Skill gem
 * 4: Camera lens
 * 5: Trophy shield
 */
export const PROP_PATHS: Record<SparkStageIndex, string> = {
  0: 'M 12 2 L 14.8 9.2 L 22 12 L 14.8 14.8 L 12 22 L 9.2 14.8 L 2 12 L 9.2 9.2 Z',
  1: 'M 12 2 C 6.5 2 2 6.5 2 12 C 2 16.4 4.9 20.1 8.8 21.4 C 9.3 21.5 9.5 21.2 9.5 21 L 9.5 19.3 C 6.7 19.9 6.1 18 6.1 18 C 5.7 16.9 5 16.6 5 16.6 C 4.1 16 5.1 16 5.1 16 C 6.1 16.1 6.6 17 6.6 17 C 7.5 18.5 8.9 18.1 9.5 17.8 C 9.6 17.2 9.8 16.7 10.1 16.5 C 7.9 16.2 5.6 15.4 5.6 11.5 C 5.6 10.4 6 9.5 6.6 8.8 C 6.5 8.5 6.2 7.5 6.7 6.1 C 6.7 6.1 7.6 5.8 9.5 7.1 C 10.3 6.9 11.1 6.8 12 6.8 C 12.9 6.8 13.7 6.9 14.5 7.1 C 16.4 5.8 17.3 6.1 17.3 6.1 C 17.8 7.5 17.5 8.5 17.4 8.8 C 18 9.5 18.4 10.4 18.4 11.5 C 18.4 15.4 16.1 16.2 13.9 16.5 C 14.3 16.8 14.6 17.4 14.6 18.4 L 14.6 21 C 14.6 21.2 14.8 21.5 15.3 21.4 C 19.1 20.1 22 16.4 22 12 C 22 6.5 17.5 2 12 2 Z',
  2: 'M 6 2 L 14 2 L 19 7 L 19 20 Q 19 22 17 22 L 6 22 Q 4 22 4 20 L 4 4 Q 4 2 6 2 Z',
  3: 'M 6 4 L 18 4 L 22 10 L 12 21 L 2 10 Z',
  4: 'M 3 7 Q 3 5 5 5 L 14 5 Q 16 5 16 7 L 16 10 L 21 7 L 21 17 L 16 14 L 16 17 Q 16 19 14 19 L 5 19 Q 3 19 3 17 Z',
  5: 'M 12 2 L 20 5 L 20 11 C 20 16.2 16.6 20.5 12 22 C 7.4 20.5 4 16.2 4 11 L 4 5 Z',
};

export const MASCOT_BODY_PATH =
  'M 96 74 L 184 74 Q 208 74 208 98 L 208 182 Q 208 206 184 206 L 96 206 Q 72 206 72 182 L 72 98 Q 72 74 96 74 Z';
