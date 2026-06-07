const btn = document.getElementById("getLocationBtn");
const result = document.getElementById("result");

// 仮の寄り道スポットデータです。
// latitude は緯度、longitude は経度です。
const spots = [
  {
    name: "高砂海浜公園",
    description: "海沿いを散歩できる、開放感のある公園です。",
    latitude: 34.7348,
    longitude: 134.7905,
  },
  {
    name: "明石海峡大橋",
    description: "景色を楽しみながら立ち寄れる人気スポットです。",
    latitude: 34.6173,
    longitude: 135.0214,
  },
  {
    name: "日岡山公園",
    description: "自然が多く、少し休憩したい時に向いています。",
    latitude: 34.7774,
    longitude: 134.8559,
  },
];

// 位置情報を取得するときの設定です。
// enableHighAccuracy を true にすると、スマホではGPSを使った高精度な取得を試します。
const locationOptions = {
  enableHighAccuracy: true,
  timeout: 10000,
  maximumAge: 0,
};

// 「行きたい」「スルー」の選択状態を一時的に保存します。
// まだFirebaseには保存せず、画面上の表示だけに使います。
const spotActions = {};

// 角度をラジアンに変換します。
function toRadian(degree) {
  return degree * (Math.PI / 180);
}

// 現在地とスポットの距離を計算します。
// 地球上の2点間の距離を求めるため、ハーサイン公式を使っています。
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

// Google Maps の車ルート案内URLを作ります。
function createGoogleMapsUrl(spot) {
  const destination = `${spot.latitude},${spot.longitude}`;

  return `https://www.google.com/maps/dir/?api=1&destination=${destination}&travelmode=driving`;
}

// 「行く」ボタンを押した時の処理です。
// 後でFirestoreに保存する場合も、この関数に処理を追加できます。
function handleGoToSpot(spot) {
  const mapsUrl = createGoogleMapsUrl(spot);
  window.open(mapsUrl, "_blank");
}

// 「行きたい」ボタンを押した時の処理です。
// 今回はFirestore保存はせず、画面表示だけ更新します。
function handleWantToGo(spot) {
  updateSpotAction(spot.name, "want");
}

// 「スルー」ボタンを押した時の処理です。
// 今回はFirestore保存はせず、画面表示だけ更新します。
function handleSkipSpot(spot) {
  updateSpotAction(spot.name, "skip");
}

// 距離を見やすい表示に変換します。
function formatDistance(distanceKm) {
  if (distanceKm < 1) {
    return `${Math.round(distanceKm * 1000)}m`;
  }

  return `${distanceKm.toFixed(1)}km`;
}

// 位置情報の精度を見やすい表示に変換します。
function formatAccuracy(accuracyMeter) {
  return `約${Math.round(accuracyMeter)}m`;
}

// 位置情報のエラー内容を、初心者にも分かりやすい日本語に変換します。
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

// ボタンを押したスポットの表示を更新します。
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

// 現在地から近い順にスポットを並べて表示します。
function showNearbySpots(currentLat, currentLng, accuracy) {
  const sortedSpots = spots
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
      };
    })
    .sort((a, b) => a.distance - b.distance);

  const spotCardsHtml = sortedSpots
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

  result.innerHTML = `
    <div class="location-box">
      <p class="label">現在地</p>
      <p>緯度: ${currentLat.toFixed(6)}</p>
      <p>経度: ${currentLng.toFixed(6)}</p>
      <p>位置情報の精度: ${formatAccuracy(accuracy)}</p>
      <p>PCブラウザでは、Wi-FiやIPアドレスから推定されるため大きくズレることがあります。</p>
    </div>

    <div class="section-title">
      <p class="label">近い順</p>
      <h2>寄り道スポット</h2>
    </div>

    <div class="spot-list">
      ${spotCardsHtml}
    </div>
  `;
}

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
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;
      const accuracy = position.coords.accuracy;

      showNearbySpots(lat, lng, accuracy);
      btn.disabled = false;
      btn.textContent = "現在地から探す";
    },
    (error) => {
      result.innerHTML = `<p class="error-message">${getLocationErrorMessage(error)}</p>`;
      btn.disabled = false;
      btn.textContent = "現在地から探す";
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
