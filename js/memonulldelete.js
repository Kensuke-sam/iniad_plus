$(function(){
    const memoKeyPrefixes = [
        encodeURIComponent("https://moocs.iniad.org"),
        encodeURIComponent("https://www.ace.toyo.ac.jp")
    ];
    for(let stg in localStorage){
        let isMemoKey = false;
        for(let p of memoKeyPrefixes){
            if(stg.indexOf(p) === 0){ isMemoKey = true; break; }
        }
        if(!isMemoKey) continue;

        let list;
        try { list = JSON.parse(localStorage[stg]); } catch(e) { continue; }
        if(!Array.isArray(list)) continue;

        const looksLikeMemoArray = list.every(function(c){
            return c === null || c === undefined || typeof c === "string";
        });
        if(!looksLikeMemoArray) continue;

        // メモは配列の位置で特定している。詰めると、別タブで開いたままのメモが違うメモを上書きするため、空の要素は残す
        const hasMemo = list.some(function(c){
            return typeof c === "string" && c !== "";
        });
        if(!hasMemo){
            delete localStorage[stg];
        }
    }
});
