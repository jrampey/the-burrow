export const navigation={
 Home:'M5 17c2 5 14 5 14-1 0-3-3-4-7-5S6 9 6 6c0-5 10-5 12-1',
 Calendar:'M6 5h12q3 0 3 3v10q0 3-3 3H6q-3 0-3-3V8q0-3 3-3ZM3 10h18M8 3v4m8-4v4',
 Lists:'M7 3h10q2 0 2 2v14q0 2-2 2H7q-2 0-2-2V5q0-2 2-2ZM8 8h.1M11 8h5M8 12h.1M11 12h5M8 16h.1M11 16h5',
 Tasks:'M4 12l5 5L20 6',
 Rewards:'M12 2.7l3.1 6.1 6.8 1-5 4.8 1.2 6.7-6.1-3.2-6.1 3.2 1.2-6.7-5-4.8 6.8-1Z',
 Meals:'M4 3v6a3 3 0 0 0 6 0V3M7 3v18m12 0V3c-3 1-4 5-4 10h4',
 Recipes:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M6 8v7m12-7v7',
 Photos:'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM3 17l6-6 5 5 3-3 4 4M16 8a1.3 1.3 0 1 0 .01 0Z'
};
const paths={...navigation,
 settings:'M10 3h4l.6 2.4 2 .9 2.2-1.1 2 3.5-1.7 1.8v3l1.7 1.8-2 3.5-2.2-1.1-2 .9L14 21h-4l-.6-2.4-2-.9-2.2 1.1-2-3.5 1.7-1.8v-3L3.2 8.7l2-3.5 2.2 1.1 2-.9ZM15 12a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
 house:'M2 11l10-8 10 8M5 9v11h5v-7h4v7h5V9',
 left:'M15 5l-7 7 7 7',right:'M9 5l7 7-7 7',down:'M5 9l7 7 7-7',
 expand:'M4 14v6h6m-6 0 16-16m-6 0h6v6',
 undo:'M9 5l-6 6 6 6M3 11h11q7 0 7 8',
 clear:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 eraser:'M9 20l-6-6L14 3l7 7-10 10H9Zm-2-10 7 7m-3 3h10',
 pen:'M4 20l1-5L17 3l4 4L9 19Zm10-14 4 4',
 close:'M6 6l12 12M6 18 18 6',back:'M5 5v14M19 5 8 12l11 7Z',next:'M19 5v14M5 5l11 7-11 7Z',
 play:'M6 4l14 8-14 8Z',pause:'M8 5v14m8-14v14',
 cup:'M4 6h13v7a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6ZM17 7h2a3 3 0 0 1 0 6h-2M3 21h16',
 lunch:'M4 10a8 6 0 0 1 16 0ZM3 13h18M4 16h16q0 4-4 4H8q-4 0-4-4Z',
 snack:'M12 8C0 2 3 22 10 21l2-1 2 1C21 22 24 2 12 8ZM12 8q0-6 5-6M12 8 8 3',
};
export function Glyph({name}:{name:keyof typeof paths}){
 return <svg className="sky-glyph" viewBox="0 0 24 24" aria-hidden="true"><path d={paths[name]}/></svg>;
}
