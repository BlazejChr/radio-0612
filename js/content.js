/*
  RADIO 06.12 — wszystkie treści w jednym miejscu.
  Zmieniaj teksty tutaj; logika w app.js ich nie zawiera.
  Każdy element tablicy "pages" to jeden ekran tekstu (najlepiej do ~280 znaków,
  żeby wygodnie mieścił się na telefonie).
*/
window.RADIO_CONTENT = {
  meta: {
    title: "Radio 06.12 · Świąteczna transmisja tylko dla Ciebie",
    broadcastDate: "06.12",
  },

  people: {
    her: "Marysia",
    herVocative: "Mania", // forma, którą zwraca się do niej list
    herNicknames: ["Mania", "Marysia", "Misia"],
    him: "Błażej",
    signature: "Bi",
  },

  cat: {
    name: "Mimi",
    // Mimi: czarna z wierzchu, biały puch w środku, żółtozielone oczy
    hint: "Mimi nadstawia uszu, kiedy sygnał jest blisko.",
  },

  ui: {
    soundOn: "Dźwięk włączony",
    soundOff: "Dźwięk wyłączony",
    tapForMusic: "Dotknij, aby włączyć muzykę",
    start: "Odbierz świąteczną transmisję",
    resume: "Wróć do audycji",
    tuneTitle: "Dostrój radio",
    tuneHelpPointer: "Przeciągnij wskazówkę na skali albo użyj strzałek.",
    tuneHelpTouch: "Przesuwaj palcem po skali radia.",
    foundLabel: "Odkryte stacje",
    signal: { none: "Sam szum", weak: "Coś słychać…", strong: "Jest sygnał!" },
    next: "Dalej",
    prev: "Wstecz",
    backToTuning: "Szukaj kolejnej stacji",
    connect: "Nawiąż połączenie",
    skipReveal: "Pokaż cały list",
    afterLetter: "Mimi ma coś dla Ciebie",
    openEnvelope: "Otwórz kopertę",
    restart: "Posłuchaj od początku",
    rereadLetter: "Przeczytaj list jeszcze raz",
    tuneDown: "Dostrój niżej",
    tuneUp: "Dostrój wyżej",
    presetLabel: "Wróć do stacji",
  },

  intro: [
    "Otwieranie świątecznej częstotliwości…",
    "Wykryto specjalną transmisję.",
    "Odbiorca: Marysia",
    "Data nadania: 06.12",
    "Ta audycja jest przeznaczona tylko dla Ciebie.",
  ],

  /*
    Częstotliwości to ukryte daty (smaczek, nigdzie nie opisany):
    1.6 = 1 czerwca, 14.1 = 14 stycznia, 21.1 = 21 stycznia.
    Skala radia: 0–25 MHz (krótkie fale). Stacje co najmniej ~2 MHz od siebie.
  */
  stations: [
    {
      id: "chwile",
      freq: 1.6,
      name: "Nasze małe chwile",
      dialName: "Chwile",
      style: "moments",
      pages: [
        {
          title: "Nasze pierwsze spotkanie",
          text: "Nawet nie masz pojęcia, jak bardzo się stresowałem, chodząc za Tobą po całej siłowni. Cały czas mi uciekałaś…",
        },
        {
          title: "Pierwsze słowa",
          text: "„Jesteś najpiękniejszą dziewczyną, jaką widziałem. Dasz mi może do siebie jakiś kontakt?” Do dzisiaj się cieszę, że wtedy nie stchórzyłem.",
        },
        {
          title: "Najważniejsze pytanie",
          text: "Doskonale pamiętam, jak bardzo bolało mnie gardło, gdy zapytałem: „Czy zostaniesz moją dziewczyną?”. Pomimo tego, że ledwo to było słychać, i tak się zgodziłaś. Dobrze, że usłyszałaś.",
        },
        {
          title: "Trzy lata później",
          text: "Po 3 latach mamy nieskończone wspólne wspomnienia. Już nie uciekasz ode mnie na siłowni (hahah).",
        },
        {
          title: "Te wakacje",
          text: "W te wakacje zrobiliśmy wiele niesamowitych rzeczy: koncert, Grunwald i wiele, wiele innych rzeczy, których nigdy nie zapomnę.",
        },
      ],
    },
    {
      id: "przyszlosc",
      freq: 14.1,
      name: "Sygnał z przyszłości",
      dialName: "Jutro",
      style: "future",
      pages: [
        "Nie wiem dokładnie, jak potoczy się dalej życie. Chyba nikt tego nie wie.",
        "Wiem za to, co chcę robić. Sprawiać codziennie, abyś była najszczęśliwszą kobietą na świecie.",
        "I wiem, że cokolwiek się wydarzy, razem jakoś damy radę.",
      ],
    },
    {
      id: "wyjatkowa",
      freq: 21.1,
      name: "Coś wyjątkowego",
      dialName: "Wyjątkowa",
      style: "statement",
      pages: [
        "Misia, powiem Ci coś, co pewnie wiesz, ale chcę to powiedzieć na głos.",
        "Widziałaś mnie w każdym stanie. W tych dobrych i w tych, których sam u siebie nie lubię. I nigdy nie odeszłaś.",
        "Kiedy wszystko się waliło, Ty po prostu byłaś obok. Znaczy to dla mnie więcej niż jakikolwiek prezent.",
        "I jesteś najbardziej empatyczną osobą, jaką znam. Pomagasz innym, nawet kiedy sama coś na tym tracisz. Nawet tego nie liczysz.",
      ],
    },
  ],

  unknownSignal: [
    "Chwileczkę…",
    "Wykryto dodatkową transmisję.",
    "Źródło: nieznane.",
    "Odbiorca: tylko jedna osoba.",
    "Próba nawiązania połączenia…",
  ],

  letter: {
    heading: "Ostatnia transmisja",
    greeting: "Mania,",
    paragraphs: [
      "zrobiłem dla Ciebie radio. Trochę dziwny prezent, wiem. Ale chciałem, żebyś chociaż raz dostała coś, co nadaje tylko dla Ciebie i nigdzie indziej.",
      "Wszystko, co usłyszałaś na tych trzech stacjach, to prawda. Tylko że łatwiej mi było to napisać, niż powiedzieć. Sama wiesz, jak u mnie kończą się ważne zdania mówione na głos: przeważnie ich nie wypowiadam, tylko myślę.",
      "Dajesz innym tyle, że czasem się zastanawiam, kto odda tyle Tobie. No więc chcę, żebym to był ja. Dzisiaj, jutro i w każdy zwykły dzień.",
      "Dziękuję Ci za te trzy lata. Za każdy wspólny trening, za Mimi i za to, że jesteś.",
    ],
    closing: "Kocham Cię, Misia.",
    signature: "Bi",
  },

  finale: {
    catLine: "Mimi ma coś dla Ciebie.",
    ticket: {
      title: "Lodowisko",
      date: "Wtorek, 8 grudnia",
      details: "Ty, ja i dwie pary łyżew. Godzinę ustalimy razem.",
      who: "Dla Marysi od Bi",
      stub: "Zaproszenie dla dwojga",
    },
    closingLines: [
      "To była jedyna taka audycja.",
      "Została nadana tylko dla Ciebie.",
      "Mam nadzieję, że sprawiła Ci tyle radości, ile ja miałem przy jej tworzeniu.",
    ],
  },
};
