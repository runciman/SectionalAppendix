// Schematic navigation only. Neighbouring shapes share boundary coordinates.
const areas = {
  scotland: {
    color: "#285d9b", point: [408, 116], label: [246, 100],
    shape: `M438 232 L425 235 413 232 397 240 382 237 375 244 370 236 359 243
      356 228 369 211 376 195 368 184 361 192 357 181 350 202 339 211 343 190
      351 166 336 179 343 159 328 157 345 141 322 139 316 128 334 123 338 110
      328 99 335 89 323 85 330 73 344 68 338 57 350 51 346 42 358 27 370 35
      382 30 400 35 430 27 426 40 406 59 380 75 398 72 386 85 413 77 432 82
      460 78 476 89 471 108 458 121 446 138 426 146 449 145 438 157 414 164
      441 164 454 171 475 171 490 181 481 194 468 198 458 211 443 216 Z
      M281 68 L285 47 306 32 311 48 299 63 289 61 Z M277 78 L282 72 278 92 270 102 Z
      M303 99 L298 81 310 86 318 102 310 110 319 119 306 115 300 124 293 111 Z
      M321 150 L308 142 322 140 334 150 Z M316 191 L320 176 330 179 326 194 Z
      M334 183 L336 172 342 169 337 181 Z M362 205 L360 194 367 194 368 201 Z
      M408 19 L414 9 428 13 424 20 Z M433 10 L439 4 443 11 437 16 Z`,
  },
  "lnw-north": {
    color: "#007b72", point: [446, 289], label: [268, 245],
    shape: `M438 232 L443 216 458 211 467 237 461 252 471 273 466 296 482 321
      470 343 450 351 432 343 418 346 400 341 384 347 370 342 352 355 358 340
      375 330 393 329 408 334 424 330 437 332 427 324 436 311 429 302 435 293
      424 290 416 297 411 289 402 276 404 261 411 254 416 242 Z
      M363 325 L371 316 381 322 376 329 Z`,
  },
  lne: {
    color: "#844f94", point: [510, 317], label: [645, 261],
    shape: `M458 211 L468 198 481 194 490 181 499 208 496 219 506 232 507 252
      522 260 530 273 546 280 545 297 556 312 542 319 525 317 547 325 561 344
      567 365 557 374 568 384 555 400 550 420 543 435 550 467 537 452 524 420
      505 396 502 372 481 358 470 343 482 321 466 296 471 273 461 252 467 237 Z`,
  },
  "lnw-south": {
    color: "#b34731", point: [475, 390], label: [268, 370],
    shape: `M432 343 L450 351 470 343 481 358 502 372 505 396 524 420 537 452
      550 467 529 465 511 453 488 448 475 430 453 416 438 391 445 371 Z`,
  },
  anglia: {
    color: "#996114", point: [589, 421], label: [676, 398],
    shape: `M568 384 L573 392 581 378 602 378 619 385 630 398 625 417 610 437
      599 441 602 448 587 453 589 461 570 464 550 467 543 435 550 420 555 400 Z`,
  },
  "western-wales": {
    color: "#477735", point: [399, 423], label: [268, 468],
    shape: `M432 343 L445 371 438 391 453 416 475 430 488 448 511 453 529 465 550 467
      517 476 485 474 462 485 430 486 413 504 401 527 387 530 376 550 363 542
      351 550 332 551 320 565 310 555 286 565 294 553 310 545 322 527 340 511
      349 493 367 488 385 494 405 490 420 475 441 458 417 464 401 461 393 453
      378 457 373 445 350 450 337 444 344 434 332 432 342 421 361 418 382 401
      389 379 379 372 386 357 370 362 352 355 370 342 384 347 400 341 418 346 Z`,
  },
  ksw: {
    color: "#a53765", point: [509, 490], label: [645, 512],
    shape: `M401 527 L413 504 430 486 462 485 485 474 517 476 550 467 576 475 603 473
      597 487 581 492 573 505 551 506 537 514 510 508 494 511 483 504 474 516
      459 515 449 525 432 520 421 530 Z M477 526 L491 518 497 525 486 531 Z`,
  },
};

export function RegionMap({ regions, liveRegions, pathFor, navigate }) {
  function link(region) {
    if (!liveRegions.has(region.id)) return { "aria-disabled": true };
    const href = pathFor(region.id);
    return {
      href,
      onClick(event) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        navigate(href);
      },
    };
  }
  return <section className="region-index container" aria-labelledby="browse-regions">
    <h2 id="browse-regions">Browse by region</h2>
    <p>Select a region to browse its lines of route. Boundaries are approximate.</p>
    <div className="region-map">
      <svg viewBox="0 0 920 580" role="group" aria-label="Great Britain railway regions">
        {regions.map((region, index) => {
          const { color, point: [x, y], label: [lx, ly], shape } = areas[region.id];
          const left = lx < x;
          const end = lx + (left ? 16 : -16);
          return <a key={region.id} {...link(region)} aria-label={region.name} style={{ "--area": color }}>
            <path className="region-shape" d={shape} />
            <g className="region-caption" aria-hidden="true">
              <path d={`M${x} ${y} H${(x + end) / 2} L${end} ${ly}`} />
              <circle cx={end} cy={ly} r="4" />
              <rect x={left ? 0 : lx - 6} y={ly - 22} width="270" height="44" fill="transparent" />
              <text x={lx} y={ly} dy=".34em" textAnchor={left ? "end" : "start"}>{region.name}</text>
            </g>
            <circle className="region-pin" cx={x} cy={y} r="5" />
            <text className="region-number" x={x} y={y} dy=".35em" textAnchor="middle" aria-hidden="true">{index + 1}</text>
          </a>;
        })}
      </svg>
    </div>
    <div className="region-key">{regions.map((region, index) =>
      <a key={region.id} {...link(region)}><span style={{ background: areas[region.id].color }} aria-hidden="true">{index + 1}</span>{region.name}</a>
    )}</div>
  </section>;
}
