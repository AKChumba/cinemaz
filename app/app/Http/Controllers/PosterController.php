<?php

namespace App\Http\Controllers;

use App\Models\Movie;

/** Placeholder poster art until Rupas Cinemaz supplies authentic distributor artwork. */
class PosterController extends Controller
{
    public function show(string $slug)
    {
        $m = Movie::where('slug', $slug)->firstOrFail();
        $h = crc32($m->slug) % 360;
        $title = htmlspecialchars($m->title, ENT_XML1);
        $lines = array_slice(explode("\n", wordwrap($title, 12, "\n", true)), 0, 4);
        $text = '';
        foreach ($lines as $i => $l) {
            $text .= '<text x="40" y="'.(330 + $i * 50).'" font-family="Georgia,serif" font-size="40" font-weight="700" fill="#fff">'.$l.'</text>';
        }
        $genre = htmlspecialchars(strtoupper($m->genre ?? 'FEATURE'), ENT_XML1);
        $svg = <<<SVG
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 600"><defs>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl($h,70%,38%)"/><stop offset="1" stop-color="hsl({$this->shift($h)},60%,10%)"/></linearGradient>
<radialGradient id="r" cx=".75" cy=".2" r=".6"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs>
<rect width="400" height="600" fill="url(#g)"/><rect width="400" height="600" fill="url(#r)"/>
<circle cx="300" cy="150" r="90" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="2"/><circle cx="300" cy="150" r="130" fill="none" stroke="#fff" stroke-opacity=".12" stroke-width="2"/>
<text x="40" y="60" font-family="Arial,sans-serif" font-size="13" letter-spacing="4" fill="#fff" fill-opacity=".75">{$genre}</text>
$text
<text x="40" y="570" font-family="Arial,sans-serif" font-size="11" letter-spacing="3" fill="#fff" fill-opacity=".5">DEMO ARTWORK</text></svg>
SVG;
        return response($svg, 200, ['Content-Type' => 'image/svg+xml', 'Cache-Control' => 'public, max-age=86400']);
    }

    private function shift(int $h): int { return ($h + 40) % 360; }
}
