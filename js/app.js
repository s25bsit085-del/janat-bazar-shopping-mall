/* =========================================================
   JANNAT BAZAR SHOPPING MALL — app.js
   Vanilla JS only. Reads FLOOR_META + SHOP_DATA from shops.js
   ========================================================= */

(function(){
  "use strict";

  const fmtPKR = n => "PKR " + n.toLocaleString("en-PK");
  const fmtNum = n => n.toLocaleString("en-PK");

  /* ---------------- Sticky nav ---------------- */
  const nav = document.getElementById("siteNav");
  function onScrollNav(){
    if(window.scrollY > 40) nav.classList.add("scrolled");
    else nav.classList.remove("scrolled");
  }
  window.addEventListener("scroll", onScrollNav, {passive:true});
  onScrollNav();

  /* ---------------- Mobile nav ---------------- */
  const navToggle = document.getElementById("navToggle");
  const navLinks = document.getElementById("navLinks");
  if(navToggle){
    navToggle.addEventListener("click", ()=>{
      navLinks.classList.toggle("mobile-open");
    });
    navLinks.querySelectorAll("a").forEach(a=>a.addEventListener("click",()=>navLinks.classList.remove("mobile-open")));
  }

  /* ---------------- Reveal on scroll ---------------- */
  const revealEls = document.querySelectorAll(".reveal");
  const io = new IntersectionObserver((entries)=>{
    entries.forEach(e=>{ if(e.isIntersecting){ e.target.classList.add("in"); io.unobserve(e.target); } });
  }, {threshold:0.14});
  revealEls.forEach(el=>io.observe(el));

  /* ---------------- Animated counters ---------------- */
  function animateCounter(el, target, opts={}){
    const dur = opts.duration || 1400;
    const start = performance.now();
    const prefix = opts.prefix || "";
    const suffix = opts.suffix || "";
    function tick(now){
      const p = Math.min(1, (now - start)/dur);
      const eased = 1 - Math.pow(1-p, 3);
      const val = Math.round(target * eased);
      el.textContent = prefix + fmtNum(val) + suffix;
      if(p < 1) requestAnimationFrame(tick);
      else el.textContent = prefix + fmtNum(target) + suffix;
    }
    requestAnimationFrame(tick);
  }
  const counterEls = document.querySelectorAll("[data-counter]");
  const counterIO = new IntersectionObserver((entries)=>{
    entries.forEach(e=>{
      if(e.isIntersecting){
        const el = e.target;
        const target = parseInt(el.dataset.counter, 10);
        animateCounter(el, target, {prefix: el.dataset.prefix||"", suffix: el.dataset.suffix||""});
        counterIO.unobserve(el);
      }
    });
  }, {threshold:0.5});
  counterEls.forEach(el=>counterIO.observe(el));

  /* =========================================================
     DERIVED STATS FROM SHOP_DATA
     ========================================================= */
  const TOTAL_SHOPS = SHOP_DATA.length;
  const ALL_PRICES = SHOP_DATA.map(s=>s.amount);
  const MIN_PRICE = Math.min(...ALL_PRICES);
  const MAX_PRICE = Math.max(...ALL_PRICES);
  const FLOOR_COUNT = 5; // display 5 retail floors in live overview

  const elTotalShops = document.getElementById("statTotalShops");
  if(elTotalShops) elTotalShops.dataset.counter = TOTAL_SHOPS;
  const elFloors = document.getElementById("statFloors");
  if(elFloors) elFloors.dataset.counter = FLOOR_COUNT;
  const elStartPrice = document.getElementById("statStartPrice");
  if(elStartPrice) elStartPrice.textContent = (MIN_PRICE/100000).toFixed(1).replace(/\.0$/,"") + " Lac";

  document.querySelectorAll("[data-total-shops]").forEach(el=> el.textContent = fmtNum(TOTAL_SHOPS));

  /* =========================================================
     FLOOR DIRECTORY (elevator panel)
     ========================================================= */
  const floorOrderCodes = Object.keys(FLOOR_META).sort((a,b)=>FLOOR_META[a].order - FLOOR_META[b].order);

  const floorImages = {
    G: "images/ground-floor-plan.jpg",
    LG: "images/ground-floor-plan.jpg",
    MZ: "images/typical-floor-plan.jpg",
    F1: "images/typical-floor-plan.jpg",
    F2: "images/typical-floor-plan.jpg",
    F3: "images/typical-floor-plan.jpg",
    F4: "images/typical-floor-plan.jpg"
  };

  const epPanel = document.getElementById("elevatorPanel");
  const floorStage = document.getElementById("floorStage");

  floorOrderCodes.forEach((code, idx)=>{
    const meta = FLOOR_META[code];
    // elevator button
    const btn = document.createElement("button");
    btn.className = "ep-btn" + (idx===0 ? " active" : "");
    btn.dataset.floor = code;
    btn.innerHTML = `<span>${meta.short}</span><span class="dot"></span>`;
    btn.addEventListener("click", ()=> selectFloor(code));
    epPanel.appendChild(btn);

    // floor card
    const card = document.createElement("div");
    card.className = "floor-card" + (idx===0 ? " show" : "");
    card.dataset.floor = code;
    card.innerHTML = `
      <div class="fc-media">
        <img src="${floorImages[code]}" alt="${meta.short} plan reference">
        <span class="fc-tag">${meta.short}</span>
      </div>
      <div class="fc-body">
        <h3>${meta.label}</h3>
        <p class="desc">${meta.desc}</p>
        <div class="fc-metrics">
          <div class="fc-metric"><div class="v">${meta.count}</div><div class="l">Total Shops</div></div>
          <div class="fc-metric"><div class="v">${meta.minArea}–${meta.maxArea} sqft</div><div class="l">Shop Size Range</div></div>
          <div class="fc-metric"><div class="v">${fmtPKR(meta.minPrice)}</div><div class="l">Starting Price</div></div>
          <div class="fc-metric"><div class="v">${fmtPKR(meta.maxPrice)}</div><div class="l">Premium Corner Units</div></div>
        </div>
        <button class="btn btn-navy" data-view-floor="${code}">View ${meta.count} Shops on This Floor</button>
      </div>`;
    floorStage.appendChild(card);
  });

  function selectFloor(code){
    epPanel.querySelectorAll(".ep-btn").forEach(b=> b.classList.toggle("active", b.dataset.floor===code));
    floorStage.querySelectorAll(".floor-card").forEach(c=> c.classList.toggle("show", c.dataset.floor===code));
  }

  floorStage.addEventListener("click", (e)=>{
    const trigger = e.target.closest("[data-view-floor]");
    if(!trigger) return;
    const code = trigger.dataset.viewFloor;
    document.getElementById("floorFilter").value = code;
    applyFilters();
    document.getElementById("listing").scrollIntoView({behavior:"smooth"});
  });

  /* populate floor filter + summary dropdown-driven select options */
  const floorFilterSel = document.getElementById("floorFilter");
  floorOrderCodes.forEach(code=>{
    const opt = document.createElement("option");
    opt.value = code;
    opt.textContent = FLOOR_META[code].short + ` (${FLOOR_META[code].count})`;
    floorFilterSel.appendChild(opt);
  });

  /* =========================================================
     SHOP LISTING — filter, sort, paginate
     ========================================================= */
  const shopGrid = document.getElementById("shopGrid");
  const listingCount = document.getElementById("listingCount");
  const pagination = document.getElementById("pagination");
  const searchInput = document.getElementById("searchInput");
  const sizeFilter = document.getElementById("sizeFilter");
  const priceFilter = document.getElementById("priceFilter");
  const sortFilter = document.getElementById("sortFilter");
  const resetBtn = document.getElementById("resetFilters");

  const PAGE_SIZE = 12;
  let currentPage = 1;
  let currentResults = SHOP_DATA.slice();

  function applyFilters(){
    const q = searchInput.value.trim().toUpperCase();
    const floor = floorFilterSel.value;
    const size = sizeFilter.value;
    const price = priceFilter.value;
    const sort = sortFilter.value;

    let list = SHOP_DATA.filter(s=>{
      if(q && !s.shopNo.includes(q)) return false;
      if(floor && s.floorCode !== floor) return false;
      if(size === "small" && s.area > 90) return false;
      if(size === "large" && s.area <= 90) return false;
      if(price === "p1" && !(s.amount < 5000000)) return false;
      if(price === "p2" && !(s.amount >= 5000000 && s.amount < 9000000)) return false;
      if(price === "p3" && !(s.amount >= 9000000 && s.amount < 15000000)) return false;
      if(price === "p4" && !(s.amount >= 15000000)) return false;
      return true;
    });

    if(sort === "price-low") list.sort((a,b)=>a.amount-b.amount);
    else if(sort === "price-high") list.sort((a,b)=>b.amount-a.amount);
    else if(sort === "area-high") list.sort((a,b)=>b.area-a.area);
    else list.sort((a,b)=> FLOOR_META[a.floorCode].order - FLOOR_META[b.floorCode].order || a.sr - b.sr);

    currentResults = list;
    currentPage = 1;
    renderGrid();
  }

  function renderGrid(){
    const total = currentResults.length;
    listingCount.innerHTML = `Showing <b>${total ? ((currentPage-1)*PAGE_SIZE+1) : 0}–${Math.min(currentPage*PAGE_SIZE,total)}</b> of <b>${total}</b> shops`;

    shopGrid.innerHTML = "";
    if(total === 0){
      shopGrid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><h4>No shops match those filters</h4><p>Try widening your search — clear a filter or reset to see all ${TOTAL_SHOPS} units.</p></div>`;
      pagination.innerHTML = "";
      return;
    }

    const start = (currentPage-1)*PAGE_SIZE;
    const pageItems = currentResults.slice(start, start+PAGE_SIZE);

    pageItems.forEach(s=>{
      const card = document.createElement("div");
      card.className = "shop-card";
      card.innerHTML = `
        <div class="sc-top">
          <span class="sc-no">${s.shopNo}</span>
          <span class="sc-status available">Available</span>
        </div>
        <div class="sc-floor">${FLOOR_META[s.floorCode].short}</div>
        <div class="sc-specs">
          <div><div class="v">${s.w}' × ${s.h}'</div><div class="l">Dimensions</div></div>
          <div><div class="v">${s.area} sqft</div><div class="l">Area</div></div>
        </div>
        <div class="sc-price">
          <div class="amount">${fmtPKR(s.amount)}</div>
          <div class="rate">${fmtNum(s.rate)} / sqft</div>
        </div>
        <div class="shop-note">Pay 30% at booking time and the shop will be confirmed.</div>`;
      card.addEventListener("click", ()=> openModal(s));
      shopGrid.appendChild(card);
    });

    renderPagination(total);
  }

  function renderPagination(total){
    const pages = Math.ceil(total / PAGE_SIZE);
    pagination.innerHTML = "";
    if(pages <= 1) return;

    const mkBtn = (label, page, opts={})=>{
      const b = document.createElement("button");
      b.textContent = label;
      if(opts.active) b.classList.add("active");
      if(opts.disabled) b.disabled = true;
      b.addEventListener("click", ()=>{ currentPage = page; renderGrid(); document.getElementById("listing").scrollIntoView({behavior:"smooth", block:"start"}); });
      return b;
    };

    pagination.appendChild(mkBtn("‹", Math.max(1,currentPage-1), {disabled: currentPage===1}));

    let range = [];
    const windowSize = 2;
    for(let p=1; p<=pages; p++){
      if(p===1 || p===pages || Math.abs(p-currentPage)<=windowSize) range.push(p);
    }
    let prev = null;
    range.forEach(p=>{
      if(prev && p - prev > 1){
        const dots = document.createElement("span");
        dots.textContent = "···"; dots.style.color = "var(--ink-soft)"; dots.style.padding="0 4px";
        pagination.appendChild(dots);
      }
      pagination.appendChild(mkBtn(String(p), p, {active: p===currentPage}));
      prev = p;
    });

    pagination.appendChild(mkBtn("›", Math.min(pages,currentPage+1), {disabled: currentPage===pages}));
  }

  [searchInput].forEach(el=> el.addEventListener("input", applyFilters));
  [floorFilterSel, sizeFilter, priceFilter, sortFilter].forEach(el=> el.addEventListener("change", applyFilters));
  resetBtn.addEventListener("click", ()=>{
    searchInput.value=""; floorFilterSel.value=""; sizeFilter.value=""; priceFilter.value=""; sortFilter.value="default";
    applyFilters();
  });

  /* =========================================================
     MODAL
     ========================================================= */
  const modalOverlay = document.getElementById("modalOverlay");
  const modalBody = document.getElementById("modalBody");

  function openModal(s){
    const meta = FLOOR_META[s.floorCode];
    modalBody.innerHTML = `
      <div class="modal-head">
        <button class="close" aria-label="Close">&times;</button>
        <div class="m-eyebrow">${meta.short} · Jannat Bazar Shopping Mall</div>
        <h3>Shop ${s.shopNo}</h3>
      </div>
      <div class="modal-body">
        <div class="m-grid">
          <div class="m-stat"><div class="l">Dimensions</div><div class="v">${s.w}' × ${s.h}'</div></div>
          <div class="m-stat"><div class="l">Covered Area</div><div class="v">${s.area} sq ft</div></div>
          <div class="m-stat"><div class="l">Rate</div><div class="v">${fmtNum(s.rate)}/sqft</div></div>
          <div class="m-stat"><div class="l">Floor</div><div class="v">${meta.label}</div></div>
        </div>
        <div class="m-price">
          <div>
            <div class="l">Total Price</div>
            <div class="v">${fmtPKR(s.amount)}</div>
          </div>
          <span class="sc-status available" style="font-size:12px;">Available</span>
        </div>
        <p style="color:var(--ink-soft); font-size:14px; line-height:1.7; margin-bottom:24px;">
          Shop ${s.shopNo} sits on the ${meta.label.toLowerCase()} of Jannat Bazar Shopping Mall — ${meta.desc.toLowerCase()}.
          Reserve this unit with a booking amount; the remaining balance can be structured into a custom installment plan.
        </p>
        <div class="m-actions">
          <a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/923352183436?text=${encodeURIComponent("Assalam-o-Alaikum, I'm interested in Shop "+s.shopNo+" ("+meta.label+", "+s.area+" sqft, "+fmtPKR(s.amount)+") at Jannat Bazar Shopping Mall. Please share more details.")}">WhatsApp Salman Baloch</a>
          <a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/923220113145?text=${encodeURIComponent("Assalam-o-Alaikum, I'm interested in Shop "+s.shopNo+" ("+meta.label+", "+s.area+" sqft, "+fmtPKR(s.amount)+") at Jannat Bazar Shopping Mall. Please share more details.")}">WhatsApp Yar Muhammad</a>
          <a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/923340121407?text=${encodeURIComponent("Assalam-o-Alaikum, I'm interested in Shop "+s.shopNo+" ("+meta.label+", "+s.area+" sqft, "+fmtPKR(s.amount)+") at Jannat Bazar Shopping Mall. Please share more details.")}">WhatsApp Salaam Baloch</a>
          <a class="btn btn-wa" target="_blank" rel="noopener" href="https://wa.me/923262376675?text=${encodeURIComponent("Assalam-o-Alaikum, I'm interested in Shop "+s.shopNo+" ("+meta.label+", "+s.area+" sqft, "+fmtPKR(s.amount)+") at Jannat Bazar Shopping Mall. Please share more details.")}">WhatsApp Meer Balach</a>
          <a class="btn btn-outline" href="tel:+923352183436">Call Salman Baloch</a>
          <a class="btn btn-outline" href="tel:+923220113145">Call Yar Muhammad</a>
          <a class="btn btn-outline" href="tel:+923340121407">Call Salaam Baloch</a>
          <a class="btn btn-outline" href="tel:+923262376675">Call Meer Balach</a>
        </div>
      </div>`;
    modalOverlay.classList.add("open");
    document.body.style.overflow = "hidden";
    modalBody.querySelector(".close").addEventListener("click", closeModal);
  }
  function closeModal(){
    modalOverlay.classList.remove("open");
    document.body.style.overflow = "";
  }
  modalOverlay.addEventListener("click", (e)=>{ if(e.target === modalOverlay) closeModal(); });
  document.addEventListener("keydown", (e)=>{ if(e.key === "Escape") closeModal(); });

  /* =========================================================
     LIGHTBOX for floor plan images
     ========================================================= */
  const lightbox = document.getElementById("lightbox");
  const lightboxImg = document.getElementById("lightboxImg");
  document.querySelectorAll("[data-zoom]").forEach(img=>{
    img.addEventListener("click", ()=>{
      lightboxImg.src = img.getAttribute("src");
      lightboxImg.alt = img.getAttribute("alt");
      lightbox.classList.add("open");
    });
  });
  lightbox.addEventListener("click", ()=> lightbox.classList.remove("open"));

  /* =========================================================
     INVESTMENT / INSTALLMENT CALCULATOR
     ========================================================= */
  const calcPrice = document.getElementById("calcPrice");
  const calcDown = document.getElementById("calcDown");
  const calcYears = document.getElementById("calcYears");
  const calcPriceVal = document.getElementById("calcPriceVal");
  const calcDownVal = document.getElementById("calcDownVal");
  const calcYearsVal = document.getElementById("calcYearsVal");
  const calcDownAmount = document.getElementById("calcDownAmount");
  const calcRemaining = document.getElementById("calcRemaining");
  const calcMonthly = document.getElementById("calcMonthly");

  function runCalc(){
    const price = parseInt(calcPrice.value,10);
    const downPct = parseInt(calcDown.value,10);
    const years = parseInt(calcYears.value,10);

    calcPriceVal.textContent = fmtPKR(price);
    calcDownVal.textContent = downPct + "%";
    calcYearsVal.textContent = years + (years===1?" Year":" Years");

    const downAmount = Math.round(price * downPct/100);
    const remaining = price - downAmount;
    const months = years*12;
    const monthly = Math.round(remaining/months);

    calcDownAmount.textContent = fmtPKR(downAmount);
    calcRemaining.textContent = fmtPKR(remaining);
    calcMonthly.textContent = fmtPKR(monthly);
  }
  [calcPrice, calcDown, calcYears].forEach(el=> el.addEventListener("input", runCalc));

  /* =========================================================
     CONTACT FORM -> WhatsApp handoff (no backend)
     ========================================================= */
  const contactForm = document.getElementById("contactForm");
  if(contactForm){
    contactForm.addEventListener("submit", (e)=>{
      e.preventDefault();
      const name = document.getElementById("cfName").value.trim();
      const phone = document.getElementById("cfPhone").value.trim();
      const interest = document.getElementById("cfInterest").value;
      const message = document.getElementById("cfMessage").value.trim();
      const text = `Assalam-o-Alaikum, my name is ${name} (${phone}). I'm interested in ${interest} at Jannat Bazar Shopping Mall.\n\n${message}`;
      window.open(`https://wa.me/923352183436?text=${encodeURIComponent(text)}`, "_blank");
    });
  }

  /* =========================================================
     FAQ accordion
     ========================================================= */
  document.querySelectorAll(".faq-item").forEach(item=>{
    const q = item.querySelector(".faq-q");
    q.addEventListener("click", ()=>{
      const isOpen = item.classList.contains("open");
      document.querySelectorAll(".faq-item.open").forEach(i=> i!==item && i.classList.remove("open"));
      item.classList.toggle("open", !isOpen);
    });
  });

  /* ---------------- init ---------------- */
  document.getElementById("footerYear").textContent = new Date().getFullYear();
  applyFilters();
  runCalc();

  document.addEventListener("click", (e)=>{
    const btn = e.target.closest(".hero-note-toggle");
    if(!btn) return;
    const box = btn.closest(".hero-note-box");
    if(!box) return;
    const extra = box.querySelector(".hero-note-extra");
    if(!extra) return;
    const isOpen = extra.classList.toggle("open");
    btn.textContent = isOpen ? "Hide details" : "Why 30%?";
  });

})();
