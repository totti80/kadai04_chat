const btn = document.getElementById("getLocationBtn");
const result = document.getElementById("result");
const moodChoices = document.getElementById("moodChoices");
const transportChoices = document.getElementById("transportChoices");
const modeChoices = document.getElementById("modeChoices");

const moods = [
  "お腹すいた",
  "観光地に行きたい",
  "映える景色見たい",
  "カフェでのんびりしたい",
  "神社に行きたい",
  "温泉入りたい",
  "ぼーっとしたい",
  "気持ちよく走りたい",
];

const transports = ["バイク", "徒歩", "自転車"];
const modes = ["近場で軽く", "少し冒険", "今日は任せる"];

const travelModeMap = {
  バイク: "driving",
  徒歩: "walking",
  自転車: "bicycling",
};

// 現在選ばれている条件です。
// mood は複数選択できるので配列で持ちます。
const selectedConditions = {
  moods: ["映える景色見たい"],
  transport: "バイク",
  mode: "今日は任せる",
};

// 仮の寄り道スポットデータです。
// moods は、そのスポットに合う気分を複数入れられます。
const spots = [
  {
    name: "高砂海浜公園",
    description: "海沿いを散歩できる、開放感のある公園です。",
    moods: ["映える景色見たい", "ぼーっとしたい", "気持ちよく走りたい"],
    latitude: 34.7348,
    longitude: 134.7905,
  },
  {
    name: "明石海峡大橋",
    description: "景色を楽しみながら立ち寄れる人気スポットです。",
    moods: ["観光地に行きたい", "映える景色見たい", "気持ちよく走りたい"],
    latitude: 34.6173,
    longitude: 135.0214,
  },
  {
    name: "日岡山公園",
    description: "自然が多く、少し休憩したい時に向いています。",
    moods: ["ぼーっとしたい", "映える景色見たい"],
    latitude: 34.7774,
    longitude: 134.8559,
  },
  {
    name: "加古川温泉 みとろ荘",
    description: "少し足を伸ばして、温泉でリセットできます。",
    moods: ["温泉入りたい", "ぼーっとしたい"],
    latitude: 34.8212,
    longitude: 134.8814,
  },
  {
    name: "鹿嶋神社",
    description: "静かな雰囲気で、気分を切り替えたい時に合います。",
    moods: ["神社に行きたい", "ぼーっとしたい"],
    latitude: 34.7898,
    longitude: 134.7848,
  },
  {
    name: "加古川駅前",
    description: "ごはんやカフェを探しやすい駅前エリアです。",
    moods: ["お腹すいた", "カフェでのんびりしたい"],
    latitude: 34.7676,
    longitude: 134.8391,
  },
];

// 位置情報を取得するときの設定です。
const locationOptions = {
  enableHighAccuracy: true,
  timeout: 10000,
  maximumAge: 0,
};

// 取得した現在地を保存しておくと、条件変更だけで再表示できます。
let currentLocation = null;

// 「行きたい」「スルー」の選択状態を一時的に保存します。
const spotActions = {};

function renderChoiceButtons(container, items, selectedValue, type) {
  container.innerHTML = items
    .map((item) => {
      const isSelected = Array.isArray(selectedValue)
        ? selectedValue.includes(item)
        : item === selectedValue;
      const selectedClass = isSelected ? "is-selected" : "";

      return `
        <button class="choice-button ${selectedClass}" type="button" data-choice-type="${type}" data-choice-value="${item}">
          ${item}
        </button>
      `;
    })
    .join("");
}

function renderControls() {
  renderChoiceButtons(moodChoices, moods, selectedConditions.moods, "mood");
  renderChoiceButtons(transportChoices, transports, selectedConditions.transport, "transport");
  renderChoiceButtons(modeChoices, modes, selectedConditions.mode, "mode");
}

// 気分ボタンは複数選択できます。
// 何も選ばれていない状態を避けるため、最後の1つは外せないようにしています。
function toggleMood(mood) {
  const isSelected = selectedConditions.moods.includes(mood);

  if (isSelected && selectedConditions.moods.length === 1) {
    return;
  }

  if (isSelected) {
    selectedConditions.moods = selectedConditions.moods.filter((selectedMood) => selectedMood !== mood);
    return;
  }

  selectedConditions.moods.push(mood);
}

// 角度をラジアンに変換します。
function toRadian(degree) {
  return degree * (Math.PI / 180);
}

// 現在地とスポットの距離を計算します。
function calculateDistance(currentLat, currentLng, spotLat, spotLng) {
  const earthRadiusKm = 6371;
  const latDifference = toRadian(spotLat - currentLat);
  const lngDifference = toRadian(spotLng - currentLng);

  const calculation =
    Math.sin(latDifference / 2) * Math.sin(latDifference / 2) +
    Math.cos(toRadian(currentLat)) *
      Math.cos(toRadian(spotLat)) *
      Math.sin(lngDifference / 2) *
      Math.sin(lngDifference / 2);

  const centralAngle = 2 * Math.atan2(Math.sqrt(calculation), Math.sqrt(1 - calculation));

  return earthRadiusKm * centralAngle;
}

function getModeRadiusKm() {
  if (selectedConditions.mode === "近場で軽く") {
    return 3;
  }

  return 10;
}

// 「今日は任せる」では、近い順に少しランダム要素を足します。
function getSortScore(spot) {
  if (selectedConditions.mode === "今日は任せる") {
    return spot.distance + Math.random() * 3;
  }

  return spot.distance;
}

// 選んだ気分のどれかに合うスポットだけを残します。
function hasSelectedMood(spot) {
  return selectedConditions.moods.some((mood) => spot.moods.includes(mood));
}

function getFilteredSpots(currentLat, currentLng) {
  const radiusKm = getModeRadiusKm();

  return spots
    .map((spot) => {
      const distance = calculateDistance(
        currentLat,
        currentLng,
        spot.latitude,
        spot.longitude
      );

      return {
        ...spot,
        distance,
        sortScore: getSortScore({ ...spot, distance }),
      };
    })
    .filter((spot) => hasSelectedMood(spot))
    .filter((spot) => spot.distance <= radiusKm)
    .sort((a, b) => a.sortScore - b.sortScore);
}

// Google Maps のルート案内URLを作ります。
function createGoogleMapsUrl(spot) {
  const destination = `${spot.latitude},${spot.longitude}`;
  const travelMode = travelModeMap[selectedConditions.transport];

  return `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=${travelMode}`;
}

function handleGoToSpot(spot) {
  const mapsUrl = createGoogleMapsUrl(spot);
  window.open(mapsUrl, "_blank");
}

function handleWantToGo(spot) {
  updateSpotAction(spot.name, "want");
}

function handleSkipSpot(spot) {
  updateSpotAction(spot.name, "skip");
}

function formatDistance(distanceKm) {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)}m`;
  }

  return `${distanceKm.toFixed(1)}km`;
}

function formatAccuracy(accuracyMeter) {
  return `約${Math.round(accuracyMeter)}m`;
}

function getLocationErrorMessage(error) {
  if (error.code === error.PERMISSION_DENIED) {
    return "位置情報の利用が許可されていません。ブラウザの位置情報設定を許可してください。";
  }

  if (error.code === error.POSITION_UNAVAILABLE) {
    return "現在地を特定できませんでした。Wi-FiやGPSの状態を確認して、もう一度お試しください。";
  }

  if (error.code === error.TIMEOUT) {
    return "位置情報の取得に時間がかかりすぎました。電波状況の良い場所で、もう一度お試しください。";
  }

  return "位置情報の取得に失敗しました。時間をおいて、もう一度お試しください。";
}

function updateSpotAction(spotName, action) {
  spotActions[spotName] = action;

  const card = document.querySelector(`[data-spot-name="${spotName}"]`);
  if (!card) {
    return;
  }

  const status = card.querySelector(".action-status");
  const wantButton = card.querySelector(".want-button");
  const skipButton = card.querySelector(".skip-button");

  wantButton.classList.toggle("is-selected", action === "want");
  skipButton.classList.toggle("is-selected", action === "skip");

  if (action === "want") {
    status.textContent = "行きたいに追加しました";
  }

  if (action === "skip") {
    status.textContent = "今回はスルーしました";
  }
}

function showNearbySpots() {
  if (!currentLocation) {
    return;
  }

  const filteredSpots = getFilteredSpots(currentLocation.lat, currentLocation.lng);
  const spotCardsHtml = filteredSpots
    .map((spot, index) => {
      const spotIndex = spots.findIndex((savedSpot) => savedSpot.name === spot.name);
      const action = spotActions[spot.name];
      const statusText =
        action === "want" ? "行きたいに追加しました" : action === "skip" ? "今回はスルーしました" : "";

      return `
        <article class="spot-card" data-spot-name="${spot.name}">
          <div class="spot-rank">${index + 1}</div>
          <div class="spot-content">
            <h3>${spot.name}</h3>
            <p>${spot.description}</p>
            <p class="distance">現在地から約 ${formatDistance(spot.distance)}</p>
            <p class="action-status">${statusText}</p>
          </div>
          <div class="spot-actions">
            <button class="map-button" type="button" data-action="go" data-spot-index="${spotIndex}">
              行く
            </button>
            <button class="action-button want-button ${action === "want" ? "is-selected" : ""}" type="button" data-action="want" data-spot-index="${spotIndex}">
              行きたい
            </button>
            <button class="action-button skip-button ${action === "skip" ? "is-selected" : ""}" type="button" data-action="skip" data-spot-index="${spotIndex}">
              スルー
            </button>
          </div>
        </article>
      `;
    })
    .join("");

  const emptyMessage = `
    <p class="empty-message">
      条件に合うスポットが見つかりませんでした。気分や寄り道モードを変えてみてください。
    </p>
  `;

  result.innerHTML = `
    <div class="location-box">
      <p class="label">現在地</p>
      <p>緯度: ${currentLocation.lat.toFixed(6)}</p>
      <p>経度: ${currentLocation.lng.toFixed(6)}</p>
      <p>位置情報の精度: ${formatAccuracy(currentLocation.accuracy)}</p>
      <p>気分: ${selectedConditions.moods.join("、")}</p>
      <p>条件: ${selectedConditions.transport} / ${selectedConditions.mode}</p>
    </div>

    <div class="section-title">
      <p class="label">半径${getModeRadiusKm()}km以内</p>
      <h2>寄り道スポット</h2>
    </div>

    <div class="spot-list">
      ${filteredSpots.length > 0 ? spotCardsHtml : emptyMessage}
    </div>
  `;
}

document.addEventListener("click", (event) => {
  const choiceButton = event.target.closest("[data-choice-type]");
  if (!choiceButton) {
    return;
  }

  if (choiceButton.dataset.choiceType === "mood") {
    toggleMood(choiceButton.dataset.choiceValue);
  } else {
    selectedConditions[choiceButton.dataset.choiceType] = choiceButton.dataset.choiceValue;
  }

  renderControls();
  showNearbySpots();
});

btn.addEventListener("click", () => {
  if (!navigator.geolocation) {
    result.innerHTML = `<p class="error-message">このブラウザは位置情報に対応していません。</p>`;
    return;
  }

  btn.disabled = true;
  btn.textContent = "取得中...";
  result.innerHTML = `<p class="loading-message">現在地を取得しています。</p>`;

  navigator.geolocation.getCurrentPosition(
    (position) => {
      currentLocation = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracy: position.coords.accuracy,
      };

      showNearbySpots();
      btn.disabled = false;
      btn.textContent = "YORIMICHI開始";
    },
    (error) => {
      result.innerHTML = `<p class="error-message">${getLocationErrorMessage(error)}</p>`;
      btn.disabled = false;
      btn.textContent = "YORIMICHI開始";
      console.error(error);
    },
    locationOptions
  );
});

result.addEventListener("click", (event) => {
  const spotButton = event.target.closest("[data-action]");
  if (!spotButton) {
    return;
  }

  const spot = spots[Number(spotButton.dataset.spotIndex)];
  if (!spot) {
    return;
  }

  if (spotButton.dataset.action === "go") {
    handleGoToSpot(spot);
  }

  if (spotButton.dataset.action === "want") {
    handleWantToGo(spot);
  }

  if (spotButton.dataset.action === "skip") {
    handleSkipSpot(spot);
  }
});

renderControls();
