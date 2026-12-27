const v=n=>`var(--${n})`;
module.exports={content:['./app/**/*.tsx','./components/**/*.tsx'],theme:{extend:{colors:{bg:v('bg'),side:v('side'),card:v('card'),ink:v('ink'),mute:v('mute'),line:v('line'),accent:'#d9732e'},fontFamily:{serif:['Fraunces','Georgia','serif']}}}}
