# Laboratornaya rabota 23

Egor Timoshenko, gruppa 477, variant 23.

Node.js 24 i MongoDB 7. Nastroyte odnouzlovoi replica set rs0 po adresu iz `.env.example`. Dlya lokalnogo zapuska v pustoi direktorii: `mongod --replSet rs0 --bind_ip 127.0.0.1 --dbpath data`, zatem v mongosh `rs.initiate()`. Dlya autentifikacii zadaite URI s authSource. `npm ci`, skopiruite `.env.example` v `.env`, zapusk `npm run task1` ... `npm run task5`. Zadanie 3 zapolnyaet million dokumentov i demonstriruet ogranichenie vyborki toArray do 1 MiB. WebSocket zadaniya 5 dostupan na `/ws`.
