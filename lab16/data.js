export const genres = ['roman','fantastika','povest','detskaya literatura','detektiv'];
const classics = [
  ['Voyna i mir','Lev Tolstoy',1869,'roman'],
  ['Prestuplenie i nakazanie','Fedor Dostoevskiy',1866,'roman'],
  ['Master i Margarita','Mihail Bulgakov',1967,'roman'],
  ['1984','George Orwell',1949,'fantastika'],
  ['The Hobbit','J. R. R. Tolkien',1937,'detskaya literatura'],
  ['Sherlock Holmes','Arthur Conan Doyle',1892,'detektiv'],
  ['The Time Machine','H. G. Wells',1895,'fantastika'],
  ['The Little Prince','Antoine de Saint-Exupery',1943,'povest'],
  ['Anna Karenina','Lev Tolstoy',1878,'roman'],
  ['Fahrenheit 451','Ray Bradbury',1953,'fantastika']
];

export function isbn13(prefix) {
  const text=String(prefix).padStart(12,'0').slice(0,12);
  const sum=[...text].reduce((n,c,i)=>n+Number(c)*(i%2?3:1),0);
  return text+((10-sum%10)%10);
}

export function validIsbn(value) {
  return /^\d{13}$/.test(value) && isbn13(value.slice(0,12))===value;
}

export function generateBooks(count,group) {
  const seed=[...group].reduce((n,c)=>n+c.charCodeAt(0),0);
  return Array.from({length:count},(_,i)=>{
    const [title,author,year,genre]=classics[(i+seed)%classics.length];
    return {id:i+1,title:count>10?`${title} (izdanie ${Math.floor(i/10)+1})`:title,author,year,genre,isbn:isbn13(`978${String(seed).padStart(3,'0')}${String(i+1).padStart(6,'0')}`),available:i%4!==0,copies:i%3+1,reviews:[]};
  });
}
