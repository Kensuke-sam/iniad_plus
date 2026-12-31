
$(function(){
    // 以前の版は Cookie に保存していて、MOOCs への通信のたびに送られていた。localStorage へ移して Cookie は消す
    for(let value of document.cookie.split(";")){
        let content = value.trim().split("=");
        if(content[0] !== "bgcolor") continue;
        if(content[1] && localStorage.getItem("bgcolor") === null){
            localStorage.setItem("bgcolor", content[1]);
        }
        document.cookie = "bgcolor=; max-age=0; path=/";
    }

    const result = localStorage.getItem("bgcolor");
    if(result){
        $(".content-wrapper").each(function(){
            // theme01.css は !important で色を付けるため、同じ強さで上書きし、内側の要素が使う変数も替える
            this.style.setProperty("background-color", result, "important");
            this.style.setProperty("--iniad-page-bg", result);
        });
    }
});
