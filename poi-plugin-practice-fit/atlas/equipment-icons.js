'use strict'
// Original 16-unit silhouettes. Keys follow the POI equipment icon index.
const red='#ff847c',orange='#ffb36f',blue='#71bdff',cyan='#68dfe7',green='#85df9a',silver='#c4d1dc',purple='#c3a3ff',white='#f1f7fa'
const plane='M7 2Q8 -1 9 2L9 5 16 8V10L9 8 9 12 12 14V15L8 14 4 15V14L7 12 7 8 0 10V8L7 5Z'
const bomber='M7 1H9V5H11V3H13V6L16 7V9H13V11H11V9H9V13L12 14V16L8 15 4 16V14L7 13V9H5V11H3V9H0V7L3 6V3H5V5H7Z'
const jet='M8 0L10 6 16 11V13L10 10 10 13 12 16 8 15 4 16 6 13 6 10 0 13V11L6 6Z'
const float='M5 1Q6 -1 7 1L8 5 13 8V10L7 8 6 11H4L5 8 0 10V8L5 5ZM0 13Q2 11 4 13T8 13T12 13T16 13V15Q14 17 12 15T8 15T4 15T0 15Z'
const night='M14 0A3 3 0 1 0 16 5Q12 5 14 0'
const turret='M1 13V9L4 6H9L12 9V13ZM0 14H14V16H0Z'
const shell='M5 12V5Q5 2 8 0Q11 2 11 5V12ZM5 13H11V15H5Z'
// Landing craft in profile, with aft wheelhouse and raised bow ramp.
const landingCraft='M0 8H5V9H12L14 4H16L14 13H2ZM1 3H6V5H1ZM2 5H4V9H2Z'
const crew='M5 5A3 3 0 1 1 11 5A3 3 0 1 1 5 5M2 15V12Q8 6 14 12V15Z'
const marks={
 1:[red,turret+'M6 7L14 1 15 3 9 8Z'],
 2:[red,turret+'M3 6L11 0 12 2 6 7ZM8 7L15 2 16 4 10 9Z'],
 3:[red,turret+'M1 7L6 0 8 1 3 8ZM5 7L10 0 12 1 7 8ZM9 7L14 0 16 1 11 8Z'],
 4:[orange,'M1 12V8L5 5H10V7L16 4V7L10 10V12ZM0 13H12V15H0Z'],
 5:[blue,'M1 12L10 3Q13 0 16 0Q16 3 13 6L4 15ZM0 10H4L6 12V16L3 14H0Z','M8 5L11 8 10 9 7 6Z'],
 6:[green,plane],7:[red,plane],8:[blue,plane],9:[orange,plane],10:[cyan,float],
 11:['#ffda48','M1 2L11 12A7.1 7.1 0 0 1 1 2ZM5 10H8V14H12V16H1V14H5ZM8 0A8 8 0 0 1 16 8H14A6 6 0 0 0 8 2ZM8 4A4 4 0 0 1 12 8H10A2 2 0 0 0 8 6Z'],
 12:[green,shell,'M1 3H3V6H1ZM13 3H15V6H13Z'],13:[red,shell,'M5 6H11V8H5Z'],
 14:[red,'M5 1H11V5H15V11H11V15H5V11H1V5H5Z'],
 15:[green,'M1 10L5 1 7 2 3 11ZM5 10L9 1 11 2 7 11ZM9 10L13 1 15 2 11 11ZM1 10H12V13H1ZM4 13H9V16H4Z'],
 16:[green,turret+'M4 7L6 0 8 1 6 8ZM8 7L10 0 12 1 10 8Z'],
 17:[cyan,'M2 4H14V12H2ZM3 1H13V3H3ZM3 13H13V15H3Z','M5 4H7V12H5ZM9 4H11V12H9Z'],
 18:[cyan,'M0 6H3L7 2V14L3 10H0ZM9 5Q12 8 9 11L8 10Q10 8 8 6ZM12 1Q19 8 12 15L11 13Q16 8 11 3Z'],
 19:[orange,'M7 7Q1 0 9 0L10 6Q16 1 16 9L10 10Q15 16 7 16L6 10Q0 15 0 7Z'],
 20:[green,landingCraft],
 21:[cyan,'M0 1H16V3H0ZM7 3H9V6Q15 5 16 11H6L2 8H0V5L6 7ZM6 13H15V15H6Z'],
 22:[cyan,plane,'M2 1H5V4H2Z'],
 23:[silver,'M1 3L8 0 15 3V8Q15 12 8 16Q1 12 1 8Z','M7 3H9V12H7Z'],
 24:[orange,'M0 6L5 4 7 10 2 12ZM3 11H5V14H9V16H0V14H3ZM7 4L16 0V10L9 9Z'],
 25:[silver,'M3 1H13V15H3ZM2 4H14V6H2ZM2 10H14V12H2Z','M4 6H12V7H4ZM4 12H12V13H4Z'],
 26:[cyan,'M11 0L9 4 12 7 16 5Q16 11 10 10L4 16 0 12 6 6Q5 0 11 0'],
 27:[orange,'M8 0L10 5 16 4 12 9 15 14 8 11 1 14 4 9 0 4 6 5Z'],
 28:[blue,'M2 0H4V16H2ZM4 1H15L11 5 15 9H4Z'],
 29:[orange,crew,'M2 1H14V3H2Z'],
 30:[green,'M7 0H9V6H7ZM7 10H9V16H7ZM0 7H6V9H0ZM10 7H16V9H10ZM7 7H9V9H7Z'],
 31:[orange,'M1 9L9 1H13V5L5 13ZM7 11L13 5H16V8L10 14ZM0 14H14V16H0Z'],
 32:[blue,'M3 2H7V13H0V9ZM9 2H13L16 9V13H9ZM6 6H10V9H6Z'],
 33:[cyan,bomber],34:[white,'M1 11L6 2Q8 0 10 2L15 11Q17 15 13 15H3Q-1 15 1 11','M5 9H11V15H5Z'],
 35:[orange,'M1 5H11V15H1ZM3 1H10V4H3ZM11 7L14 4H16L13 10H11Z'],
 36:[green,'M1 10H15L13 15H3ZM3 5H10V9H3ZM9 5L16 2V5L9 8Z'],
 37:[blue,bomber],38:[green,jet],39:[red,jet],40:[orange,jet],41:[silver,plane],
 42:[cyan,'M2 1H14V4H9V11H7V4H2ZM0 12H16V14H0Z'],
 43:[green,float],44:[green,bomber],45:[green,plane,night],46:[blue,plane,night],47:[cyan,bomber,night],
 48:[purple,bomber],49:[red,bomber],50:[cyan,float,night],51:[red,float,night],
 52:[green,crew,'M3 5Q8 -3 13 5V6H3Z'],
 54:[silver,'M1 14Q0 10 5 9Q0 4 7 4Q11 -3 15 4Q18 9 10 9L5 14Z'],
 55:[purple,'M2 6A6 6 0 1 1 14 6Q14 10 9 12H7Q2 10 2 6M6 13H10V16H6Z'],
 56:[cyan,jet],57:[green,jet,'M1 2H5V4H1Z'],58:[red,plane,night],
 59:[red,'M0 10L8 1 16 10V14L8 10 0 14Z'],60:[green,jet,'M4 5H12V7H4Z']
}
module.exports=function icons(){
 return Object.fromEntries(Object.entries(marks).map(([id,[color,shape,accent]])=>{
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" width="16" height="16"><path fill="'+color+'" d="'+shape+'"/>'+(accent?'<path fill="'+(color===white?'#233643':white)+'" d="'+accent+'"/>':'')+'</svg>'
  return [id,'data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')]
 }))
}
