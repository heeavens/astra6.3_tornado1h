const paths={
 storm:'<path d="M2 5c2-3 17-3 20 0-3 2-15 2-18 1m17 3c-4 2-12 2-16 1m13 3c-2 2-7 2-10 2m8 2c-2 2-5 2-7 2m4 2-2 1"/>',
 radar:'<path d="M20.2 7.5A9.2 9.2 0 1 1 15.8 3.6M16.5 10a5 5 0 1 1-3.1-2.8M12 12 21 3"/><circle cx="12" cy="12" r="1"/>',
 cross:'<circle cx="12" cy="12" r="8"/><path d="M12 1v6m0 10v6M1 12h6m10 0h6"/><circle cx="12" cy="12" r="1"/>',
 play:'<path d="M6 3.4v17.2l14-8.6z" fill="currentColor" stroke-linejoin="round"/>',
 cloud:'<path d="M6.5 17H6a4.5 4.5 0 0 1-.7-8.94A6.2 6.2 0 0 1 17 6.6a5.2 5.2 0 0 1 1.5 10.37H17"/><path d="m13 10-4 6h5l-4 6"/>',
 garage:'<path d="M2 21V8l10-5 10 5v13M6 21V10h12v11M6 14h12M6 18h12"/>',
 keys:'<rect x="1.5" y="5" width="21" height="14" rx="2"/><path d="M5 9h.3m3.3 0H9m3 0h.3m3.2 0h.3M19 9h.1M5 12h.3m3.3 0H9m3 0h.3m3.2 0h.3m3.2 0h.1M8 15.5h8"/>',
 config:'<path d="m9.3 4 .8-2.2h3.8l.8 2.2 2 .9 2.2-.9 2.5 2.8-.9 2.3.8 2 1.3.8v2.5l-2.3.9-1 2.1.7 2-2.9 2.1-2.1-1.1-2 .4-1.2 1.6-3.2-.7-.5-2.3-2-1.2-2 .4-1.7-3L4 13.7v-2.3L2.1 10 3.4 6.6l2.4.2L7.3 5z"/><circle cx="12" cy="12" r="3.6"/>',
 settings:'<circle cx="12" cy="12" r="3.5"/><path d="m9.62 3.8.49-1.83h3.78l.49 1.83 2.23.94 1.64-.95 2.68 2.67-.96 1.66.92 2.2 1.81.5v3.78l-1.81.5-.92 2.2.96 1.66-2.68 2.67-1.64-.95-2.23.94-.49 1.83h-3.78l-.49-1.83-2.23-.94-1.64.95-2.68-2.67.96-1.66-.92-2.2-1.81-.5v-3.78l1.81-.5.92-2.2-.96-1.66 2.68-2.67 1.64.95z" transform="translate(.8 .3) scale(.93)"/>',
 sound:'<path d="M3 9h4l5-4v14l-5-4H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
 mute:'<path d="M3 9h4l5-4v14l-5-4H3zM16 9l6 6m-6 0 6-6"/>',
 expand:'<path d="M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6"/>',
 shrink:'<path d="M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3"/>',
 arrow:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
 right:'<path d="m9 5 7 7-7 7"/>',left:'<path d="m15 5-7 7 7 7"/>',
 chev:'<path d="m6 5 6 7-6 7m7-14 6 7-6 7"/>',
 close:'<path d="m5 5 14 14m0-14L5 19"/>',
 map:'<path d="m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6-12v15"/>',
 pin:'<path d="M19.5 10C19.5 15 12 22 12 22S4.5 15 4.5 10a7.5 7.5 0 0 1 15 0Z"/><circle cx="12" cy="10" r="2.65"/>',
 wind:'<path d="M3 8h9a3 3 0 1 0-3-3M1 12h18a3 3 0 1 0-3-3M4 16h10a3 3 0 1 1-3 3"/>',
 probe:'<path d="M12 9v9m-6 4 6-6 6 6M8 5a5 5 0 0 0 0 7m8 0a5 5 0 0 0 0-7M5 2a9 9 0 0 0 0 13m14 0a9 9 0 0 0 0-13"/><circle cx="12" cy="8.5" r="1"/>',
 car:'<path d="M3 18h18v-6l-2-2-2-5H7l-2 5-2 2zM5 10h14m-13 4h2m8 0h2M5 18v2m14-2v2"/>',
 fix:'<path d="M21 7a6 6 0 0 1-7.5 7L6 21.5a2.5 2.5 0 0 1-3.5-3.5l7.5-7.5A6 6 0 0 1 17 3l-4 4 4 4Z"/>',
 shield:'<path d="m12 2 8 3v6c0 5-4 9-8 11-4-2-8-6-8-11V5z"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
 cam:'<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="4"/>',
 drop:'<path d="M12 2c-2 4-7 9-7 13a7 7 0 1 0 14 0c0-4-5-9-7-13Z"/>',
 pressure:'<path d="M4 19a10 10 0 1 1 16 0M12 14l4-6"/><circle cx="12" cy="14" r="1.5"/>',
 warning:'<path d="M11 4a1.2 1.2 0 0 1 2 0l9 15a1.1 1.1 0 0 1-1 1.8H3A1.1 1.1 0 0 1 2 19zM12 9v5m0 3h.01"/>',
 pause:'<rect x="6" y="4" width="3" height="16"/><rect x="15" y="4" width="3" height="16"/>',
 nav:'<path d="m12 3 8 18-8-4-8 4z"/>',
 plus:'<path d="M4 12h16M12 4v16"/>',minus:'<path d="M4 12h16"/>',
 money:'<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M5 12h.1m13.9 0h.1"/>',
 stats:'<path d="M4 20V10m5 10V5m6 15v-7m5 7V3"/>',
 back:'<path d="M21 12H3m8-8-8 8 8 8"/>',
 fuel:'<path d="M3 21h12m-10 0V3h9v18M5 10h9m0 2c7-2 1 8 6 7a2 2 0 0 0 1-2V8l-4-4m2 2v3h2"/>',
 exit:'<path d="M10 3H4v18h6m-1-9h13m-5-5 5 5-5 5"/>',
 sync:'<path d="M4 12a8 8 0 1 0 2-5L3 10m0-6v6h6"/>',
 flash:'<path d="M14 2 4 14h7l-1 8 10-13h-7z"/>',
 anchor:'<path d="M12 8v14m-9-9q1 7 9 9 8-2 9-9l-3 2M3 13l3 2M7 11h10"/><circle cx="12" cy="5" r="3"/>'
}
export function icon(name,cls=''){
 return '<svg class="icon '+cls+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(paths[name]||'')+'</svg>'
}
export function icons(element=document){
 for(const el of element.querySelectorAll('i[data-i]'))el.outerHTML=icon(el.dataset.i)
}

