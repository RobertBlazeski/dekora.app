import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { fold } from '../src/logic/fold';

/**
 * The shop's icon pack for categories: the owner picks one in the admin, the shop's menu draws it.
 *
 * One family: 24×24 grid, 2 px of air around, one line of 1.6 with round ends and corners, no fills
 * (a dot is a line of no length), so every icon is a single path in `currentColor`.
 * A new icon = one line in PATHS and one in CATEGORY_ICONS; the API accepts any id like `a-z0-9-`.
 */
const PATHS = {
  heart: 'M12 20.51C7.25 17.15 3 13.58 3 9.13A4.95 4.95 0 0 1 7.95 4.19C9.63 4.19 11.11 5.08 12 6.46C12.89 5.08 14.37 4.19 16.05 4.19A4.95 4.95 0 0 1 21 9.13C21 13.58 16.75 17.15 12 20.51Z',
  hearts: 'M8.8 20.24C5.64 18 2.8 15.62 2.8 12.66A3.3 3.3 0 0 1 6.1 9.36C7.22 9.36 8.21 9.95 8.8 10.88C9.39 9.95 10.38 9.36 11.5 9.36A3.3 3.3 0 0 1 14.8 12.66C14.8 15.62 11.96 18 8.8 20.24ZM17.5 9.92C15.55 8.53 13.8 7.07 13.8 5.24A2.03 2.03 0 0 1 15.83 3.21C16.52 3.21 17.13 3.57 17.5 4.14C17.87 3.57 18.48 3.21 19.17 3.21A2.03 2.03 0 0 1 21.2 5.24C21.2 7.07 19.45 8.53 17.5 9.92Z',
  rose: 'M6.2 7.6A5.8 4.8 0 0 1 17.8 7.6C17.8 11.5 15.5 14.2 12 14.2S6.2 11.5 6.2 7.6ZM17.8 7.6C16.8 9.5 14.8 10.6 12.2 10.6C10.2 10.6 8.8 9.5 8.8 7.9C8.8 6.4 10.1 5.3 11.8 5.3C13.2 5.3 14.2 6.1 14.2 7.2M12 14.2L12 21.2M12 21.2C9 21.2 7 19.7 6.6 16.8C9.6 16.9 11.6 18.4 12 21.2Z',
  tulip: 'M7.2 3.4L9.7 5.9L12 2.8L14.3 5.9L16.8 3.4L16.8 8.6C16.8 11.6 14.8 13.6 12 13.6S7.2 11.6 7.2 8.6ZM12 13.6L12 21.2M12 21.2C8.3 21.2 5.8 19 5.6 15.2C9.3 15.4 11.8 17.6 12 21.2ZM12 21.2C15.7 21.2 18.2 19 18.4 15.2C14.7 15.4 12.2 17.6 12 21.2Z',
  daisy: 'M9.86 6.83A2.58 2.58 0 1 1 14.14 6.83A2.58 2.58 0 1 1 17.17 9.86A2.58 2.58 0 1 1 17.17 14.14A2.58 2.58 0 1 1 14.14 17.17A2.58 2.58 0 1 1 9.86 17.17A2.58 2.58 0 1 1 6.83 14.14A2.58 2.58 0 1 1 6.83 9.86A2.58 2.58 0 1 1 9.86 6.83ZM9.4 12A2.6 2.6 0 1 0 14.6 12A2.6 2.6 0 1 0 9.4 12Z',
  bouquet: 'M8.4 6.4A3.6 3.6 0 1 0 15.6 6.4A3.6 3.6 0 1 0 8.4 6.4ZM12 6.4L12.01 6.4M8.5 9.9A2.9 2.9 0 1 1 8.4 5.2M15.5 9.9A2.9 2.9 0 1 0 15.6 5.2M4 11.8L10.2 17.6L13.8 17.6L20 11.8C17.7 13.2 15 13.9 12 13.9S6.3 13.2 4 11.8ZM10.2 17.6L8.7 21.2M13.8 17.6L15.3 21.2M12 17.6L12 21.2',
  'flower-paper': 'M9.38 9.24L13.04 2.9L13.73 5.5L16.27 4.33L16.53 7.11L19.12 6.42L15.47 12.75M8.13 6.65L11.24 13.05L18.33 12.54L10.82 17.2L7.85 15.49ZM7.85 15.49L4.8 18.11L10.07 21.15L10.82 17.2',
  'march-8': 'M4.5 7A3.9 4.2 0 1 0 12.3 7A3.9 4.2 0 1 0 4.5 7ZM2.8 16.2A5.6 5 0 1 0 14 16.2A5.6 5 0 1 0 2.8 16.2ZM15.8 3.2L17.1 4.5L18.5 3L19.9 4.5L21.2 3.2L21.2 6.6C21.2 8.3 20.1 9.5 18.5 9.5S15.8 8.3 15.8 6.6ZM18.5 9.5L18.5 21.2M18.5 17.4C18.5 15.4 19.4 14.2 21.2 13.7',
  gift: 'M4 7.6L20 7.6A1.2 1.2 0 0 1 21.2 8.8L21.2 10.6A1.2 1.2 0 0 1 20 11.8L4 11.8A1.2 1.2 0 0 1 2.8 10.6L2.8 8.8A1.2 1.2 0 0 1 4 7.6ZM4.6 11.8L4.6 19A2.2 2.2 0 0 0 6.8 21.2L17.2 21.2A2.2 2.2 0 0 0 19.4 19L19.4 11.8M12 7.6L12 21.2M12 7.6C10.9 4.6 9.3 2.8 7.2 2.8A2.4 2.4 0 0 0 7.2 7.6M12 7.6C13.1 4.6 14.7 2.8 16.8 2.8A2.4 2.4 0 0 1 16.8 7.6',
  'rose-box': 'M3.1 7.2A2.9 2.9 0 1 0 8.9 7.2A2.9 2.9 0 1 0 3.1 7.2ZM8.9 5.9A3.1 3.1 0 1 0 15.1 5.9A3.1 3.1 0 1 0 8.9 5.9ZM15.1 7.2A2.9 2.9 0 1 0 20.9 7.2A2.9 2.9 0 1 0 15.1 7.2ZM6 7.2L6.01 7.2M12 5.9L12.01 5.9M18 7.2L18.01 7.2M3.9 10.1L20.1 10.1A1.1 1.1 0 0 1 21.2 11.2L21.2 12.7A1.1 1.1 0 0 1 20.1 13.8L3.9 13.8A1.1 1.1 0 0 1 2.8 12.7L2.8 11.2A1.1 1.1 0 0 1 3.9 10.1ZM4.4 13.8L4.4 19A2.2 2.2 0 0 0 6.6 21.2L17.4 21.2A2.2 2.2 0 0 0 19.6 19L19.6 13.8M12 13.8L12 21.2',
  teddy: 'M3.8 13A8.2 7.8 0 1 0 20.2 13A8.2 7.8 0 1 0 3.8 13ZM5.4 8.5A3 3 0 1 1 9.7 5.3M18.6 8.5A3 3 0 1 0 14.3 5.3M8.7 15.9A3.3 2.5 0 1 0 15.3 15.9A3.3 2.5 0 1 0 8.7 15.9ZM12 15.6L12.01 15.6M8.5 11L8.51 11M15.5 11L15.51 11',
  sweet: 'M8.68 14.78A4.32 4.32 0 1 0 15.32 9.22A4.32 4.32 0 1 0 8.68 14.78ZM8.15 14L2.83 14.54L7.92 20.59L9.36 15.44M14.64 8.56L16.09 3.41L21.17 9.46L15.85 10M9.93 8.21C9.77 11.53 14.23 12.47 14.07 15.79',
  chocolate: 'M5.2 12.2L5.2 4.8A2 2 0 0 1 7.2 2.8L16.8 2.8A2 2 0 0 1 18.8 4.8L18.8 12.2M12 2.8L12 11.4M5.2 7.4L18.8 7.4M4.4 12L6.9 13.7L9.5 12L12 13.7L14.5 12L17.1 13.7L19.6 12L19.6 19.2A2 2 0 0 1 17.6 21.2L6.4 21.2A2 2 0 0 1 4.4 19.2Z',
  cake: 'M2.8 21.2L21.2 21.2M4.6 21.2L4.6 13.4A2 2 0 0 1 6.6 11.4L17.4 11.4A2 2 0 0 1 19.4 13.4L19.4 21.2M4.6 15C5.8 15 5.9 16.5 7.1 16.5S8.4 15 9.6 15S10.8 16.5 12 16.5S13.3 15 14.5 15S15.8 16.5 17 16.5S18.2 15 19.4 15M7.6 11.4L7.6 7.2M12 11.4L12 7.2M16.4 11.4L16.4 7.2M7.6 3.6L7.61 3.6M12 3.6L12.01 3.6M16.4 3.6L16.41 3.6',
  cupcake: 'M6 13.6L7.3 19.6A2 2 0 0 0 9.3 21.2L14.7 21.2A2 2 0 0 0 16.7 19.6L18 13.6M10 16.8L10.4 18.4M14 16.8L13.6 18.4M6.2 13.6A3 3 0 0 1 5.8 7.6A6.5 5.4 0 0 1 18.2 7.6A3 3 0 0 1 17.8 13.6Z',
  candle: 'M7.6 21.2L7.6 12.2A1.6 1.6 0 0 1 9.2 10.6L14.8 10.6A1.6 1.6 0 0 1 16.4 12.2L16.4 21.2M4.4 21.2L19.6 21.2M12 10.6L12 8.8M12 2.8C13.7 4.3 14.3 5.3 14.3 6.4A2.3 2.3 0 0 1 9.7 6.4C9.7 5.3 10.3 4.3 12 2.8ZM7.6 14.4C9 14.4 9.1 16.4 10.5 16.4S11.8 13.7 13.2 13.7S14.5 15 16.4 15',
  balloon: 'M12 16C8.5 16 5.8 12.8 5.8 9.1A6.2 6.3 0 0 1 18.2 9.1C18.2 12.8 15.5 16 12 16ZM12 16L10.8 17.9L13.2 17.9ZM12 17.9C12 19.6 10.7 19.6 10.7 21.2M14.9 8.9A2.9 3 0 0 0 12.5 6',
  balloons: 'M8.7 6.4A3.3 3.6 0 1 0 15.3 6.4A3.3 3.6 0 1 0 8.7 6.4ZM2.8 9.4A3.1 3.4 0 1 0 9 9.4A3.1 3.4 0 1 0 2.8 9.4ZM15 9.4A3.1 3.4 0 1 0 21.2 9.4A3.1 3.4 0 1 0 15 9.4ZM12 10L12 21.2M5.9 12.8C6.2 16.2 8.2 19 12 21.2M18.1 12.8C17.8 16.2 15.8 19 12 21.2',
  'balloon-arch': 'M2.8 18.48A2.72 2.72 0 1 0 8.24 18.48A2.72 2.72 0 1 0 2.8 18.48ZM2.8 12.93A2.72 2.72 0 1 0 8.24 12.93A2.72 2.72 0 1 0 2.8 12.93ZM4.38 7.76A2.72 2.72 0 1 0 9.82 7.76A2.72 2.72 0 1 0 4.38 7.76ZM9.28 5.52A2.72 2.72 0 1 0 14.72 5.52A2.72 2.72 0 1 0 9.28 5.52ZM14.18 7.76A2.72 2.72 0 1 0 19.62 7.76A2.72 2.72 0 1 0 14.18 7.76ZM15.76 12.93A2.72 2.72 0 1 0 21.2 12.93A2.72 2.72 0 1 0 15.76 12.93ZM15.76 18.48A2.72 2.72 0 1 0 21.2 18.48A2.72 2.72 0 1 0 15.76 18.48Z',
  champagne: 'M5.31 6.59L10.63 7.81L8.97 12.93A2.26 2.26 0 0 1 4.56 11.91ZM6.25 14.62L5 20.04M2.8 19.53L7.21 20.54M13.37 7.81L18.69 6.59L19.44 11.91A2.26 2.26 0 0 1 15.03 12.93ZM17.75 14.62L19 20.04M16.79 20.54L21.2 19.53M12 3.17L12 5.28M8.16 3.26L9.02 4.51M15.84 3.26L14.98 4.51',
  rings: 'M2.8 15.4A5.5 5.5 0 1 0 13.8 15.4A5.5 5.5 0 1 0 2.8 15.4ZM10.2 15.4A5.5 5.5 0 1 0 21.2 15.4A5.5 5.5 0 1 0 10.2 15.4ZM5.9 3.2L10.7 3.2L12.3 5.4L8.3 9.6L4.3 5.4Z',
  envelope: 'M5.2 5L18.8 5A2.4 2.4 0 0 1 21.2 7.4L21.2 16.6A2.4 2.4 0 0 1 18.8 19L5.2 19A2.4 2.4 0 0 1 2.8 16.6L2.8 7.4A2.4 2.4 0 0 1 5.2 5ZM3.6 6.8L10.4 12.2A2.6 2.6 0 0 0 13.6 12.2L20.4 6.8',
  card: 'M6.6 2.8L17.4 2.8A2.2 2.2 0 0 1 19.6 5L19.6 19A2.2 2.2 0 0 1 17.4 21.2L6.6 21.2A2.2 2.2 0 0 1 4.4 19L4.4 5A2.2 2.2 0 0 1 6.6 2.8ZM12 12.04C10.21 10.77 8.6 9.42 8.6 7.74A1.87 1.87 0 0 1 10.47 5.87C11.1 5.87 11.66 6.21 12 6.73C12.34 6.21 12.9 5.87 13.53 5.87A1.87 1.87 0 0 1 15.4 7.74C15.4 9.42 13.79 10.77 12 12.04ZM8.6 16.8L15.4 16.8',
  calendar: 'M5.8 4.8L18.2 4.8A2.4 2.4 0 0 1 20.6 7.2L20.6 18.8A2.4 2.4 0 0 1 18.2 21.2L5.8 21.2A2.4 2.4 0 0 1 3.4 18.8L3.4 7.2A2.4 2.4 0 0 1 5.8 4.8ZM3.4 9.8L20.6 9.8M8 2.8L8 6.8M16 2.8L16 6.8M12 17.78C10.52 16.74 9.2 15.63 9.2 14.25A1.54 1.54 0 0 1 10.74 12.71C11.26 12.71 11.72 12.98 12 13.42C12.28 12.98 12.74 12.71 13.26 12.71A1.54 1.54 0 0 1 14.8 14.25C14.8 15.63 13.48 16.74 12 17.78Z',
  graduation: 'M12 4.2L2.8 8.8L12 13.4L21.2 8.8ZM6.4 10.6L6.4 16C6.4 17.7 8.9 19.2 12 19.2S17.6 17.7 17.6 16L17.6 10.6M21.2 8.8L21.2 15.2',
  star: 'M12 3.2L14.59 9.24L21.13 9.83L16.18 14.16L17.64 20.57L12 17.2L6.36 20.57L7.82 14.16L2.87 9.83L9.41 9.24Z',
  kid: 'M4.65 12.39A7.35 8.23 0 1 0 19.35 12.39A7.35 8.23 0 1 0 4.65 12.39ZM4.85 10.63A2.16 2.16 0 0 0 5.04 14.94M19.15 10.63A2.16 2.16 0 0 1 18.96 14.94M12 4.16C10.14 5.24 10.33 7.79 12.2 8.08C13.57 8.28 14.25 6.9 13.37 6.02M9.26 15.92C10.82 17.39 13.18 17.39 14.74 15.92M8.67 12.2L8.68 12.2M15.33 12.2L15.34 12.2',
  pram: 'M4.8 11L20.4 11A7.8 6.4 0 0 1 4.8 11ZM12.6 11L12.6 3.2A7.8 7.8 0 0 1 20.4 11M4.8 11L4 8.4A2 2 0 0 0 2.8 7.1M7 19.4A1.8 1.8 0 1 0 10.6 19.4A1.8 1.8 0 1 0 7 19.4ZM14.6 19.4A1.8 1.8 0 1 0 18.2 19.4A1.8 1.8 0 1 0 14.6 19.4Z',
  'baby-bottle': 'M8.4 10L15.6 10A2 2 0 0 1 17.6 12L17.6 18.8A2.4 2.4 0 0 1 15.2 21.2L8.8 21.2A2.4 2.4 0 0 1 6.4 18.8L6.4 12A2 2 0 0 1 8.4 10ZM7 7.2L17 7.2M8 7.2L8 10M16 7.2L16 10M9 7.2C9 5.9 10.1 5.7 10.2 4.5A1.8 1.7 0 0 1 13.8 4.5C13.9 5.7 15 5.9 15 7.2M14.4 14L17.6 14M14.4 17.2L17.6 17.2',
  pacifier: 'M9.6 8.8L9.6 5.2A2.4 2.4 0 0 1 14.4 5.2L14.4 8.8M6.2 8.8L17.8 8.8A2 2 0 0 1 17.8 12.8L6.2 12.8A2 2 0 0 1 6.2 8.8ZM8.8 12.8A4.4 4.4 0 1 0 15.2 12.8',
  dove: 'M20.6 9.3L18.3 7.9A2.9 2.9 0 0 0 13.6 9.2C12.7 6.5 10.6 4 7.2 2.8C5.9 6.5 6.6 10.3 9 13.1C7.3 14.6 5.2 15.6 2.8 16L5.8 17.9L5.2 20.4C10.4 21.8 18.6 20.7 18.6 11.9L18.6 10.7Z',
  butterfly: 'M12 11.6C10.3 8.7 7.8 6.6 5.3 6.4C3 6.2 2.4 8.2 3 10.3C3.6 12.5 5.1 13.8 7.4 14C5.6 14.6 4.7 15.9 5.1 17.7C5.5 19.7 7.2 20.6 9 19.7C10.7 18.8 11.7 17.2 12 15.2M12 11.6C13.7 8.7 16.2 6.6 18.7 6.4C21 6.2 21.6 8.2 21 10.3C20.4 12.5 18.9 13.8 16.6 14C18.4 14.6 19.3 15.9 18.9 17.7C18.5 19.7 16.8 20.6 15 19.7C13.3 18.8 12.3 17.2 12 15.2M12 11.6L12 18.2M12 11.6C12 8.2 11.6 5.2 9.7 3.2M12 11.6C12 8.2 12.4 5.2 14.3 3.2',
  tree: 'M12 2.8L7.4 8.6L9.6 8.6L5.4 13.4L7.8 13.4L3.8 18.2L20.2 18.2L16.2 13.4L18.6 13.4L14.4 8.6L16.6 8.6ZM12 18.2L12 21.2',
  snowflake: 'M12 12L12 2.8M9.9 3.8L12 5.9L14.1 3.8M12 12L19.97 7.4M18.05 6.08L17.28 8.95L20.15 9.72M12 12L19.97 16.6M20.15 14.28L17.28 15.05L18.05 17.92M12 12L12 21.2M14.1 20.2L12 18.1L9.9 20.2M12 12L4.03 16.6M5.95 17.92L6.72 15.05L3.85 14.28M12 12L4.03 7.4M3.85 9.72L6.72 8.95L5.95 6.08',
  bell: 'M4.38 17.9C5.92 16.25 6.44 14.4 6.44 11.31A5.56 5.56 0 0 1 17.56 11.31C17.56 14.4 18.08 16.25 19.62 17.9ZM12 5.75L12 3.27M9.32 17.9A2.68 2.68 0 0 0 14.68 17.9',
  egg: 'M12 2.8C15.8 2.8 19.2 8.2 19.2 13.4A7.2 7.8 0 0 1 4.8 13.4C4.8 8.2 8.2 2.8 12 2.8ZM5.2 10.6L7.5 12.5L9.8 10.6L12 12.5L14.2 10.6L16.5 12.5L18.8 10.6M5.3 16.2C7 17.1 9.3 17.6 12 17.6S17 17.1 18.7 16.2',
  moon: 'M20.24 15.04A8.92 8.92 0 1 1 9.85 3.28A7.25 7.25 0 0 0 20.24 15.04ZM17.49 3.18L18.47 5.26L20.76 5.55L19.08 7.13L19.51 9.38L17.49 8.27L15.47 9.38L15.9 7.13L14.23 5.55L16.51 5.26Z',
  pumpkin: 'M12 8C10.8 7.2 9.3 6.9 7.8 7.1C4.8 7.5 2.8 10.4 2.8 14S4.8 20.6 7.8 21C9.3 21.2 10.8 20.9 12 20.4C13.2 20.9 14.7 21.2 16.2 21C19.2 20.6 21.2 17.6 21.2 14S19.2 7.5 16.2 7.1C14.7 6.9 13.2 7.2 12 8ZM9 10.9C8.1 12.9 8.1 15.1 9 17.1M15 10.9C15.9 12.9 15.9 15.1 15 17.1M12 8C12 5.5 12.6 3.7 14.5 2.8',
  sun: 'M7.8 12A4.2 4.2 0 1 0 16.2 12A4.2 4.2 0 1 0 7.8 12ZM12 2.8L12 4.8M18.51 5.49L17.09 6.91M21.2 12L19.2 12M18.51 18.51L17.09 17.09M12 21.2L12 19.2M5.49 18.51L6.91 17.09M2.8 12L4.8 12M5.49 5.49L6.91 6.91',
  house: 'M2.8 11.2L10.7 4A2 2 0 0 1 13.3 4L21.2 11.2M5 9.4L5 18.8A2.2 2.2 0 0 0 7.2 21L16.8 21A2.2 2.2 0 0 0 19 18.8L19 9.4M12 17.25C10.26 16.01 8.7 14.71 8.7 13.08A1.81 1.81 0 0 1 10.51 11.26C11.13 11.26 11.67 11.59 12 12.1C12.33 11.59 12.87 11.26 13.49 11.26A1.81 1.81 0 0 1 15.3 13.08C15.3 14.71 13.74 16.01 12 17.25Z',
  briefcase: 'M5 7.4L19 7.4A2.2 2.2 0 0 1 21.2 9.6L21.2 18A2.2 2.2 0 0 1 19 20.2L5 20.2A2.2 2.2 0 0 1 2.8 18L2.8 9.6A2.2 2.2 0 0 1 5 7.4ZM8.6 7.4L8.6 5.8A2 2 0 0 1 10.6 3.8L13.4 3.8A2 2 0 0 1 15.4 5.8L15.4 7.4M2.8 12.2C5.6 13.8 8.6 14.6 12 14.6S18.4 13.8 21.2 12.2M12 13.4L12 15.8',
  camera: 'M5 6.8L7.2 6.8L8.5 4.8A1.6 1.6 0 0 1 9.9 4L14.1 4A1.6 1.6 0 0 1 15.5 4.8L16.8 6.8L19 6.8A2.2 2.2 0 0 1 21.2 9L21.2 17.8A2.2 2.2 0 0 1 19 20L5 20A2.2 2.2 0 0 1 2.8 17.8L2.8 9A2.2 2.2 0 0 1 5 6.8ZM8.4 13.2A3.6 3.6 0 1 0 15.6 13.2A3.6 3.6 0 1 0 8.4 13.2Z',
  crown: 'M4.6 17.4L2.8 7.4L7.8 11.2L12 4.2L16.2 11.2L21.2 7.4L19.4 17.4ZM4.6 20.8L19.4 20.8',
  sparkles: 'M9.8 6.4C10.98 10.71 12.49 12.22 16.8 13.4C12.49 14.58 10.98 16.09 9.8 20.4C8.62 16.09 7.11 14.58 2.8 13.4C7.11 12.22 8.62 10.71 9.8 6.4ZM18.6 2.8L18.6 7.6M16.2 5.2L21 5.2M19.4 17.2L19.4 20.2M17.9 18.7L20.9 18.7',
  'bow-tie': 'M9.8 10L4.6 6.8A1.2 1.2 0 0 0 2.8 7.8L2.8 16.2A1.2 1.2 0 0 0 4.6 17.2L9.8 14M14.2 10L19.4 6.8A1.2 1.2 0 0 1 21.2 7.8L21.2 16.2A1.2 1.2 0 0 1 19.4 17.2L14.2 14M11.2 9.4L12.8 9.4A1.4 1.4 0 0 1 14.2 10.8L14.2 13.2A1.4 1.4 0 0 1 12.8 14.6L11.2 14.6A1.4 1.4 0 0 1 9.8 13.2L9.8 10.8A1.4 1.4 0 0 1 11.2 9.4Z',
  dress: 'M8.6 2.8L8.6 6.4C8.6 8.2 9.6 9 9.6 10.6L5.2 19.4C7.2 20.6 9.5 21.2 12 21.2S16.8 20.6 18.8 19.4L14.4 10.6C14.4 9 15.4 8.2 15.4 6.4L15.4 2.8M8.6 5.6C9.6 6.5 10.7 6.9 12 6.9S14.4 6.5 15.4 5.6M9.6 10.6L14.4 10.6',
  mug: 'M3.5 8.6L16.3 8.6L16.3 18A3.2 3.2 0 0 1 13.1 21.2L6.7 21.2A3.2 3.2 0 0 1 3.5 18ZM16.3 10.8L17.5 10.8A3.2 3.2 0 0 1 17.5 17.2L16.3 17.2M7.5 2.8C6.7 3.8 6.7 4.8 7.5 5.8M12.3 2.8C11.5 3.8 11.5 4.8 12.3 5.8',
  perfume: 'M7.4 10L16.6 10A2.6 2.6 0 0 1 19.2 12.6L19.2 18.6A2.6 2.6 0 0 1 16.6 21.2L7.4 21.2A2.6 2.6 0 0 1 4.8 18.6L4.8 12.6A2.6 2.6 0 0 1 7.4 10ZM10.4 2.8L13.6 2.8A1.2 1.2 0 0 1 14.8 4L14.8 5.8A1.2 1.2 0 0 1 13.6 7L10.4 7A1.2 1.2 0 0 1 9.2 5.8L9.2 4A1.2 1.2 0 0 1 10.4 2.8ZM10.4 7L10.4 10M13.6 7L13.6 10M12 18.11C10.68 17.17 9.5 16.18 9.5 14.95A1.37 1.37 0 0 1 10.87 13.57C11.34 13.57 11.75 13.82 12 14.21C12.25 13.82 12.66 13.57 13.13 13.57A1.37 1.37 0 0 1 14.5 14.95C14.5 16.18 13.32 17.17 12 18.11Z',
  lipstick: 'M7.2 13L16.8 13L16.8 19.2A2 2 0 0 1 14.8 21.2L9.2 21.2A2 2 0 0 1 7.2 19.2ZM8.8 13L8.8 9.4L15.2 9.4L15.2 13M8.8 9.4L8.8 6.2A1.4 1.4 0 0 1 9.5 5L13.7 2.9A1 1 0 0 1 15.2 3.8L15.2 9.4',
} as const;

export type CategoryIconId = keyof typeof PATHS;

export interface CategoryIconInfo {
  id: CategoryIconId;
  /** For the admin (English). */
  label: string;
  /** What the owner may type to find it, in English, Macedonian and Albanian. */
  words: readonly string[];
}

/** In the order the picker shows them: love and flowers, gifts, parties, family, seasons, the rest. */
export const CATEGORY_ICONS: readonly CategoryIconInfo[] = [
  { id: 'heart', label: 'Heart', words: ['love', 'valentine', 'romance', 'љубов', 'срце', 'вљубени', 'dashuri', 'zemër'] },
  { id: 'hearts', label: 'Two hearts', words: ['love', 'couple', 'together', 'friends', 'парови', 'љубов', 'пријатели', 'çift', 'miq'] },
  { id: 'rose', label: 'Rose', words: ['flower', 'roses', 'роза', 'рози', 'ружа', 'trëndafil'] },
  { id: 'tulip', label: 'Tulip', words: ['flower', 'spring', 'mother', 'mum', 'лале', 'цвеќе', 'мајка', 'пролет', 'lule', 'nënë'] },
  { id: 'daisy', label: 'Daisy', words: ['flower', 'flowers', 'summer', 'маргаритка', 'цвеќе', 'цвет', 'lule'] },
  { id: 'bouquet', label: 'Bouquet', words: ['flowers', 'roses', 'букет', 'букети', 'цвеќе', 'buqetë', 'lule'] },
  { id: 'flower-paper', label: 'Wrapped flower', words: ['single', 'rose', 'tulip', 'paper', 'one', 'sorry', 'една', 'роза', 'хартија', 'цвет', 'një', 'lule'] },
  { id: 'march-8', label: '8 March', words: ['women', 'day', 'eight', 'wife', '8', 'март', 'осми', 'март', 'жена', 'ден', 'на', 'жената', 'gruas', 'tetë', 'mars'] },
  { id: 'gift', label: 'Gift', words: ['present', 'just', 'because', 'surprise', 'подарок', 'без', 'повод', 'изненадување', 'dhuratë'] },
  { id: 'rose-box', label: 'Box with flowers', words: ['box', 'boxes', 'roses', 'flowers', 'кутија', 'кутии', 'рози', 'kuti'] },
  { id: 'teddy', label: 'Teddy bear', words: ['bear', 'plush', 'toy', 'мече', 'мечиња', 'плишано', 'играчка', 'arush', 'pelush'] },
  { id: 'sweet', label: 'Sweet', words: ['candy', 'sweets', 'bonbon', 'слатко', 'слатки', 'бонбони', 'ëmbëlsira'] },
  { id: 'chocolate', label: 'Chocolate', words: ['bar', 'choco', 'sweet', 'чоколадо', 'чоколада', 'çokollatë'] },
  { id: 'cake', label: 'Birthday cake', words: ['birthday', 'candles', 'party', 'роденден', 'торта', 'ditëlindje', 'tortë'] },
  { id: 'cupcake', label: 'Cupcake', words: ['muffin', 'sweet', 'dessert', 'мафин', 'колач', 'десерт', 'kek', 'ëmbëlsirë'] },
  { id: 'candle', label: 'Candle', words: ['light', 'scented', 'home', 'свеќа', 'мирисна', 'qiri'] },
  { id: 'balloon', label: 'Balloon', words: ['party', 'birthday', 'балон', 'балони', 'balona'] },
  { id: 'balloons', label: 'Bunch of balloons', words: ['party', 'birthday', 'helium', 'балони', 'хелиум', 'balona'] },
  { id: 'balloon-arch', label: 'Balloon arch', words: ['decoration', 'party', 'garland', 'балони', 'декорација', 'арка', 'лак', 'dekorim', 'hark'] },
  { id: 'champagne', label: 'Champagne glasses', words: ['party', 'celebration', 'toast', 'new', 'year', 'прослава', 'шампањ', 'забава', 'festë', 'shampanjë'] },
  { id: 'rings', label: 'Wedding rings', words: ['wedding', 'anniversary', 'engagement', 'bride', 'свадба', 'годишнина', 'веридба', 'невеста', 'dasmë', 'përvjetor', 'unaza'] },
  { id: 'envelope', label: 'Letter', words: ['thank', 'you', 'message', 'invitation', 'благодарност', 'писмо', 'порака', 'покана', 'faleminderit', 'letër'] },
  { id: 'card', label: 'Greeting card', words: ['thank', 'you', 'message', 'note', 'картичка', 'честитка', 'kartolinë', 'urim'] },
  { id: 'calendar', label: 'Calendar', words: ['date', 'event', 'day', 'month', 'календар', 'датум', 'настан', 'ден', 'kalendar', 'datë'] },
  { id: 'graduation', label: 'Graduation cap', words: ['school', 'diploma', 'student', 'prom', 'матура', 'дипломирање', 'училиште', 'diplomim', 'matura', 'shkollë'] },
  { id: 'star', label: 'Star', words: ['best', 'favourite', 'popular', 'top', 'ѕвезда', 'најдобро', 'омилено', 'yll'] },
  { id: 'kid', label: 'Child', words: ['kids', 'children', 'boy', 'girl', 'деца', 'дете', 'fëmijë'] },
  { id: 'pram', label: 'Baby pram', words: ['baby', 'newborn', 'stroller', 'бебе', 'новороденче', 'количка', 'bebe', 'foshnje'] },
  { id: 'baby-bottle', label: 'Baby bottle', words: ['baby', 'milk', 'newborn', 'бебе', 'шише', 'bebe', 'shishe'] },
  { id: 'pacifier', label: 'Dummy', words: ['baby', 'pacifier', 'newborn', 'бебе', 'цуцла', 'bebe', 'biberon'] },
  { id: 'dove', label: 'Dove', words: ['christening', 'baptism', 'peace', 'holy', 'communion', 'крштевка', 'гулаб', 'мир', 'pagëzim', 'pëllumb'] },
  { id: 'butterfly', label: 'Butterfly', words: ['spring', 'girl', 'пеперутка', 'пролет', 'flutur'] },
  { id: 'tree', label: 'Christmas tree', words: ['christmas', 'new', 'year', 'winter', 'holiday', 'божиќ', 'нова', 'година', 'елка', 'krishtlindje', 'viti', 'i', 'ri'] },
  { id: 'snowflake', label: 'Snowflake', words: ['winter', 'snow', 'christmas', 'зима', 'снег', 'снегулка', 'dimër', 'borë'] },
  { id: 'bell', label: 'Bell', words: ['christmas', 'school', 'wedding', 'ѕвоно', 'божиќ', 'zile', 'kambanë'] },
  { id: 'egg', label: 'Easter egg', words: ['easter', 'велигден', 'јајце', 'pashkë', 'vezë'] },
  { id: 'moon', label: 'Moon and star', words: ['bajram', 'eid', 'ramadan', 'night', 'бајрам', 'рамазан', 'месечина', 'bajram', 'ramazan', 'hënë'] },
  { id: 'pumpkin', label: 'Pumpkin', words: ['halloween', 'autumn', 'fall', 'тиква', 'есен', 'вештерки', 'kungull', 'vjeshtë'] },
  { id: 'sun', label: 'Sun', words: ['summer', 'get', 'well', 'sunny', 'лето', 'сонце', 'оздравување', 'verë', 'diell'] },
  { id: 'house', label: 'House', words: ['home', 'new', 'home', 'moving', 'дом', 'куќа', 'нов', 'дом', 'вселување', 'shtëpi'] },
  { id: 'briefcase', label: 'Briefcase', words: ['business', 'company', 'corporate', 'office', 'фирма', 'бизнис', 'компанија', 'biznes', 'kompani'] },
  { id: 'camera', label: 'Camera', words: ['photo', 'picture', 'memories', 'фото', 'слика', 'спомен', 'foto', 'kujtim'] },
  { id: 'crown', label: 'Crown', words: ['queen', 'princess', 'king', 'luxury', 'круна', 'кралица', 'принцеза', 'mbretëreshë', 'kurorë'] },
  { id: 'sparkles', label: 'Sparkles', words: ['new', 'special', 'luxury', 'premium', 'magic', 'ново', 'специјално', 'луксуз', 'e', 're', 'speciale'] },
  { id: 'bow-tie', label: 'Bow tie', words: ['men', 'him', 'man', 'father', 'dad', 'маж', 'за', 'него', 'татко', 'машка', 'burrë', 'baba'] },
  { id: 'dress', label: 'Dress', words: ['women', 'her', 'girl', 'fashion', 'жена', 'за', 'неа', 'девојка', 'фустан', 'grua', 'fustan'] },
  { id: 'mug', label: 'Mug', words: ['cup', 'coffee', 'tea', 'шолја', 'кафе', 'чај', 'filxhan', 'kafe'] },
  { id: 'perfume', label: 'Perfume', words: ['scent', 'beauty', 'bottle', 'парфем', 'мирис', 'parfum'] },
  { id: 'lipstick', label: 'Lipstick', words: ['make-up', 'makeup', 'beauty', 'cosmetics', 'шминка', 'кармин', 'козметика', 'убавина', 'grim', 'buzëkuq'] },
];

export const isCategoryIcon = (id: string | null | undefined): id is CategoryIconId => !!id && Object.hasOwn(PATHS, id);

/** Icons for what the owner typed ("роденден", "rodenden", "cake"): every word must match somewhere. */
export function searchCategoryIcons(q: string): readonly CategoryIconInfo[] {
  const want = fold(q).split(' ').filter(Boolean);
  if (!want.length) return CATEGORY_ICONS;
  return CATEGORY_ICONS.filter((i) => {
    const has = fold(`${i.label} ${i.words.join(' ')}`).split(' ');
    return want.every((w) => has.some((h) => h.startsWith(w)));
  });
}

// ---------- the automatic icon ----------
// First match wins, so the particular comes before the general ("нова година" before "ново", "роза во
// кутија" before "роза"). Each entry is the start of a word; "$" = the whole word; "a+b" = both.
// Compared folded, so one spelling covers Cyrillic, Latin typing and letters without ë or ç.
const RULES: readonly (readonly [CategoryIconId, string])[] = [
  ['march-8', '8 март|осми март|8 march|8 mars|жена|жената|womens day|women s day|dita e gruas'],
  ['pram', 'бебе|новороден|baby|newborn|foshnj'],
  ['dove', 'крштев|крштен|christening|baptis|pagëzim|причест|communion'],
  ['moon', 'бајрам|рамазан|bajram|eid$|ramadan|ramazan'],
  ['egg', 'велигден|easter|pashk'],
  ['pumpkin', 'вештерк|halloween|тикв|pumpkin|есен|autumn|vjesht'],
  ['tree', 'божиќ|божик|christmas|xmas|krishtlindj|нова година|новогоди|new year|viti i ri|vit i ri|елка'],
  ['champagne', 'моминск|ергенск|hen party|bachelor|шампањ|champagn|shampanj'],
  ['rings', 'свадб|венчавк|невест|младенц|wedding|bride|dasm|martes|nuse|веридб|свршувачк|engagement|fejes|годишнин|anniversar|përvjetor|прстен'],
  ['cake', 'роденден|birthday|ditëlindj|торт|cake|tort'],
  ['graduation', 'матур|диплом|graduat|diplom|апсолвент|училиш|студент|school|shkoll'],
  ['heart', 'вљубен|заљубен|валентин|valentin|љубов|романт|love|romant|dashuri|срце|zemër'],
  ['envelope', 'благодар|thank|faleminder|falënder|falender|mirënjohj'],
  ['teddy', 'мече|мечк|мечињ|плиш|teddy|bear|plush|arush|pelush'],
  ['balloon-arch', 'балон+арк|балон+декор|balloon+arch|balloon+decor|balona+dekor|декорац|decorat|dekor'],
  ['balloon', 'балон|balloon|balon'],
  ['bouquet', 'букет|bouquet|buqet'],
  ['rose-box', 'кути|box|kuti'],
  ['flower-paper', 'една роза|една ружа|единечн|single|извин|прости|sorry|apolog|falje'],
  ['rose', 'роза|рози|ружа|ружи|rose|trëndaf'],
  ['chocolate', 'чокол|chocol|çokoll'],
  ['cupcake', 'мафин|колач|cupcake|muffin|десерт|dessert'],
  ['sweet', 'слатк|благ|бонбон|sweet|candy|candies|bonbon|ëmbël|ëmbl'],
  ['candle', 'свеќ|candle|qiri'],
  ['mug', 'шолј|шолји|mug|cup$|cups$|кафе|coffee|чај|filxhan|kafe'],
  ['perfume', 'парфем|мирис|perfum|parfum|parfem'],
  ['lipstick', 'шминк|козмет|кармин|убавин|makeup|make up|cosmet|beaut|grim|bukuri'],
  ['camera', 'фото|слики|photo|foto'],
  ['card', 'картич|честит|покан|card|kartolin|urim|invitation'],
  ['tulip', 'мајка|мајчин|мама|mother|mum|mom$|nëna|nënë|лале|лалињ|tulip|пролет|spring|pranver'],
  ['briefcase', 'фирм|бизнис|компани|корпорат|деловн|business|compan|corporat|office|biznes|kompani|firma'],
  ['bow-tie', 'маж$|мажи|машк|за него|татко|дедо|him$|men$|man$|father|dad$|burr|babai'],
  ['dress', 'за неа|девојк|женск|her$|women|woman|girl|grua|vajz'],
  ['kid', 'деца|дете|детск|kid|child|fëmij|femij'],
  ['house', 'нов дом|дом$|куќа|вселув|new home|house|home$|shtëpi'],
  ['hearts', 'парови|двојк|couple|çift|пријател|другар|friend|miq'],
  ['snowflake', 'зима|зимск|снег|winter|snow|dimër|dimëror'],
  ['sun', 'оздрав|get well|shërim|лето|летн|сонц|summer|sun$'],
  ['daisy', 'цвет|цвеќ|flower|lule'],
  ['butterfly', 'пеперут|butterfl|flutur'],
  ['crown', 'кралиц|принцез|круна|queen|princess|crown|mbret'],
  ['champagne', 'прослав|забав|журк|party|celebrat|fest'],
  ['star', 'најпродав|најдобр|омилен|popular|best$|bestsell|top$|favourit|favorit'],
  ['sparkles', 'ново$|нови$|специјал|луксуз|премиум|new$|special|luxur|premium|luks'],
  ['calendar', 'настан|датум|календар|event|calendar|kalendar'],
];
let rules: { icon: CategoryIconId; any: string[][] }[] | null = null;

/** The icon that fits a category's name (the owner's own word first, then the translations). */
export function guessCategoryIcon(name: string, nameEn?: string | null, nameSq?: string | null): CategoryIconId {
  rules ??= RULES.map(([icon, any]) => ({ icon, any: any.split('|').map((a) => a.split('+').map((s) => ' ' + fold(s) + (s.endsWith('$') ? ' ' : ''))) }));
  for (const n of [name, nameEn, nameSq]) {
    const hay = ` ${fold(n)} `;
    const hit = rules.find((r) => r.any.some((all) => all.every((s) => hay.includes(s))));
    if (hit) return hit.icon;
  }
  return 'gift';
}

/** The icon a category has: the owner's choice, else the automatic one. */
export function categoryIcon(c: { name: string; nameEn?: string | null; nameSq?: string | null; icon?: string | null }): CategoryIconId {
  return isCategoryIcon(c.icon) ? c.icon : guessCategoryIcon(c.name, c.nameEn, c.nameSq);
}

/** Draws an icon of the pack: `<dk-cat-icon icon="teddy" [size]="28" />`. An unknown id shows the gift. */
@Component({
  selector: 'dk-cat-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg
    [attr.width]="size()"
    [attr.height]="size()"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    [attr.stroke-width]="stroke()"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path [attr.d]="path()" />
  </svg>`,
  styles: `
    :host { display: inline-flex; flex: none; line-height: 0; }
    svg { display: block; }
  `,
})
export class CategoryIcon {
  readonly icon = input<string | null | undefined>(null);
  readonly size = input(24);
  /** In grid units. Only for standing next to thinner icons; the pack is drawn for 1.6. */
  readonly stroke = input(1.6);
  protected readonly path = computed(() => {
    const id = this.icon();
    return PATHS[isCategoryIcon(id) ? id : 'gift'];
  });
}
