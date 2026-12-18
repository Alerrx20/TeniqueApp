export type Unit = 'kg' | 'g' | 'ml' | 'l' | 'unit' | 'tsp' | 'bunch' | 'pinch'

export type Difficulty = 'easy' | 'medium' | 'hard'

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: 'Fácil',
  medium: 'Media',
  hard: 'Difícil',
}

/** The 14 allergens that EU law requires to be declared */
export type Allergen =
  | 'gluten'
  | 'crustaceans'
  | 'egg'
  | 'fish'
  | 'peanut'
  | 'soy'
  | 'dairy'
  | 'tree-nuts'
  | 'celery'
  | 'mustard'
  | 'sesame'
  | 'sulphites'
  | 'lupin'
  | 'molluscs'

export const ALLERGEN_LABELS: Record<Allergen, string> = {
  gluten: 'Gluten',
  crustaceans: 'Crustáceos',
  egg: 'Huevo',
  fish: 'Pescado',
  peanut: 'Cacahuete',
  soy: 'Soja',
  dairy: 'Lácteos',
  'tree-nuts': 'Frutos de cáscara',
  celery: 'Apio',
  mustard: 'Mostaza',
  sesame: 'Sésamo',
  sulphites: 'Sulfitos',
  lupin: 'Altramuces',
  molluscs: 'Moluscos',
}

export const ALLERGENS = Object.keys(ALLERGEN_LABELS) as Allergen[]

export type Diet = 'vegan' | 'vegetarian' | 'gluten-free' | 'lactose-free'

export const DIET_LABELS: Record<Diet, string> = {
  vegan: 'Vegana',
  vegetarian: 'Vegetariana',
  'gluten-free': 'Sin gluten',
  'lactose-free': 'Sin lactosa',
}

export type Category = 'starters' | 'mains' | 'desserts'

export const CATEGORY_LABELS: Record<Category, string> = {
  starters: 'Entrantes',
  mains: 'Platos principales',
  desserts: 'Postres',
}

/** Units in the order the recipe editor offers them */
export const UNITS: Unit[] = ['g', 'kg', 'ml', 'l', 'unit', 'tsp', 'bunch', 'pinch']

/** A draft is only visible to its author until it is published */
export type RecipeStatus = 'draft' | 'published'

export interface Ingredient {
  quantity: number
  unit: Unit
  name: string
  note?: string
}

export interface Step {
  text: string
  /** Indexes of the ingredients used in this step */
  ingredients: number[]
  /** Photo of the step (optional) */
  photo?: string
}

/** Tones of the gradient that stands in for the photo: background, main, secondary, accent */
export type Tone = [string, string, string, string]

export interface Recipe {
  id: string
  title: string
  description?: string
  region: string
  category: Category
  minutes: number
  difficulty: Difficulty
  /** Estimated cost per serving in euros; null when the author did not give one */
  pricePerServing: number | null
  servings: number
  diets: Diet[]
  allergens: Allergen[]
  /** Text or photo generated with AI */
  aiGenerated: boolean
  /** Official Tenique catalogue recipe (otherwise it comes from the community) */
  official: boolean
  author?: { name: string; color: string; avatarUrl?: string | null }
  /** Account that wrote the recipe (community recipes created in the app) */
  authorId?: string
  status: RecipeStatus
  rating: number
  ratingCount: number
  tone: Tone
  /** Photo URL (optional): until there is one, the `tone` gradient is shown */
  photo?: string
  ingredients: Ingredient[]
  steps: Step[]
}

/** Allergens in the recipe that clash with the user's profile */
export const conflictingAllergens = (r: Recipe, allergies: readonly Allergen[]) =>
  r.allergens.filter((a) => allergies.includes(a))

export const allergenList = (list: readonly Allergen[]) => list.map((a) => ALLERGEN_LABELS[a].toLowerCase()).join(', ')
