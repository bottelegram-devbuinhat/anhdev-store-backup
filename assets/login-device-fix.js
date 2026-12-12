/* login-device-fix-v1: label scroll region for keyboard/touch users */
(function(){function tag(){var o=document.getElementById("loginHistOut");if(!o)return;var w=o.querySelector(".table-wrap");if(w&&!w.dataset.ldf){w.dataset.ldf="1";w.tabIndex=0;w.setAttribute("role","region");w.setAttribute("aria-label","Bảng lịch sử đăng nhập, cuộn ngang để xem đủ cột")}}
var t=0;new MutationObserver(function(){if(t||document.hidden)return;t=setTimeout(function(){t=0;tag()},300)}).observe(document.documentElement,{childList:true,subtree:true});tag()})();
