import globals from 'globals'
export default [{files:['src/**/*.js'],languageOptions:{globals:globals.browser},rules:{
 'no-undef':'error','no-const-assign':'error','no-self-assign':'error','no-unreachable':'error',
 'no-dupe-keys':'error','no-duplicate-case':'error','no-unused-vars':['warn',{args:'none'}]
}}]
