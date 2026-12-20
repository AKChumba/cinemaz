export interface AuthUser { id: number; name: string; email: string; role: 'super_admin' | 'manager' | 'cashier' | 'inspector' | 'customer' }
export interface Movie {
    id: number; title: string; slug: string; synopsis: string | null; genre: string | null; language: string; age_rating: string;
    duration_min: number; release_date: string | null; score: number | null; poster_url: string | null; backdrop_url: string | null;
    trailer_url: string | null; status: string; tagline: string | null; director: string | null; cast: { name: string; character: string | null; photo: string | null }[] | null;
}
export interface Seat { id: number; row: string; number: number; col: number; type: 'standard' | 'vip' | 'accessible'; price: number; status: 'available' | 'held' | 'sold' | 'mine' }
export interface SeatMapData { seats: Seat[]; cols: number }
export interface ShowtimeDto { id: number; movie: { title: string; slug: string; poster_url: string | null; age_rating: string; duration_min: number }; location?: string | null; address?: string | null; hall: string; format: string; starts_at: string; time: string }
export type PageProps<T = Record<string, unknown>> = T & {
    app: { name: string }; locations: { id: number; name: string; city: string | null }[]; selectedLocations: number[]; auth: { user: AuthUser | null }; flash: { success?: string; error?: string };
};
