export interface Location { id: number; name: string; city: string | null; address?: string | null; phone?: string | null }
export interface Movie {
  id: number; title: string; slug: string; synopsis: string | null; genre: string | null; language: string; age_rating: string; duration_min: number;
  release_date: string | null; score: number | null; poster_url: string | null; backdrop_url: string | null; trailer_url: string | null; status: string;
  tagline: string | null; director: string | null; cast: { name: string; character: string | null; photo: string | null }[] | null;
}
export interface NextTimes { label: string; times: { id: number; time: string; left: number; location: string | null }[] }
export interface HomeFeed { now_showing: (Movie & { next?: NextTimes | null })[]; coming_soon: Movie[] }
export interface Time { id: number; time: string; location: string; hall: string; format: string; price: number; vip: number; seats_left: number }
export interface Day { date: string; label: string; times: Time[] }
export interface ShowtimeInfo {
  id: number; movie: { title: string; slug: string; poster_url: string | null; age_rating: string; duration_min: number };
  location: string | null; address: string | null; hall: string; format: string; starts_at: string;
}
export interface Seat { id: number; row: string; number: number; col: number; type: 'standard' | 'vip' | 'accessible'; price: number; status: 'available' | 'held' | 'sold' | 'mine' }
export interface SeatMap { showtime: ShowtimeInfo; seats: Seat[]; cols: number }
export interface Hold { hold_token: string; expires_at: string; subtotal: number; seats: { id: number; label: string; type: string; price: number }[] }
export interface BookingRow { reference: string; status: string; total: number; tickets: number; movie: string; poster: string | null; starts_at: string; upcoming: boolean }
export interface BookingDetail {
  reference: string; status: string; total: number; discount: number; paid_at: string | null; showtime: ShowtimeInfo;
  tickets: { seat: string; type: string; status: string; qr: string }[];
}
export interface PayStatus { status: string; payment: string | null; message: string | null }
export interface StaffShow { id: number; movie: string; poster_url: string | null; location: string | null; hall: string; format: string; starts_at: string; left: number; price: number }
export interface SaleStatus extends PayStatus { reference: string; total: number; tickets: { seat: string; qr: string }[] }
export interface ScanResult {
  result: 'ok' | 'used' | 'void' | 'invalid' | 'wrong_day' | 'wrong_location'; today: number;
  ticket: null | { seat: string; movie: string; hall: string; location?: string | null; when: string; customer: string; reference: string; used_at: string | null };
}
