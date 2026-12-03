export function documentation(app) {
  const spec={openapi:'3.0.3',info:{title:'Biblioteka - laboratornaya 16',version:'1.0.0',description:'Gruppa 477. Variant 23. Dannye hranyatsya v pamyati.'},servers:[{url:'/'}],paths:{},components:{securitySchemes:{bearerAuth:{type:'http',scheme:'bearer',bearerFormat:'JWT'}},schemas:{
    Book:{type:'object',required:['title','author','year','genre','isbn'],properties:{title:{type:'string',example:'Novaya kniga'},author:{type:'string'},year:{type:'integer',minimum:1},genre:{type:'string',enum:['roman','fantastika','povest','detskaya literatura','detektiv']},isbn:{type:'string',pattern:'^[0-9]{13}$'},available:{type:'boolean'},copies:{type:'integer',minimum:0}}},
    Register:{type:'object',required:['email','password','name'],properties:{email:{type:'string',format:'email'},password:{type:'string',minLength:10},name:{type:'string'}}},
    Login:{type:'object',required:['email','password'],properties:{email:{type:'string',format:'email'},password:{type:'string'}}},
    Review:{type:'object',required:['rating','comment'],properties:{rating:{type:'integer',minimum:1,maximum:5},comment:{type:'string'}}}
  }}};
  function route(method,path,summary,options,...handlers){
    const key=path.replace(/:([a-zA-Z]+)/g,'{$1}');
    const parameters=[...path.matchAll(/:([a-zA-Z]+)/g)].map(match=>({name:match[1],in:'path',required:true,schema:{type:'integer',minimum:1}}));
    for(const name of options.query||[])parameters.push({name,in:'query',schema:{type:['limit','page','year','yearFrom','yearTo'].includes(name)?'integer':'string'}});
    const operation={summary,parameters,responses:Object.fromEntries([200,201,400,401,403,404,409,429,500].map(code=>[code,{description:({200:'Uspeshno',201:'Sozdano',400:'Oshibka validacii',401:'Trebuetsya vhod',403:'Dostup zapreshchen',404:'Ne naideno',409:'Dublikat',429:'Limit zaprosov',500:'Oshibka servera'})[code]}]))};
    if(options.secure)operation.security=[{bearerAuth:[]}];
    if(options.body)operation.requestBody={required:true,content:{'application/json':{schema:options.partial?{...spec.components.schemas[options.body],required:undefined}:{$ref:`#/components/schemas/${options.body}`}}}};
    if(options.csv)operation.requestBody={required:true,content:{'multipart/form-data':{schema:{type:'object',required:['file'],properties:{file:{type:'string',format:'binary'}}}},'text/csv':{schema:{type:'string',example:'title,author,year,genre,isbn\nNovaya kniga,Avtor,2020,roman,9780306406157'}}}};
    (spec.paths[key]||={})[method]=operation;
    app[method](path,...handlers);
  }
  return {spec,route};
}
