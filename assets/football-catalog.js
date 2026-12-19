// Fixed starter roster; historical associations, not live transfers. Review before release.
const groups = [
  [
    "Brasileirão",
    "Brasil",
    [
      [
        "Flamengo",
        "Pedro|Brasil|Avançado",
        "Arrascaeta|Uruguai|Médio"
      ],
      [
        "Palmeiras",
        "Gustavo Gómez|Paraguai|Defesa",
        "Raphael Veiga|Brasil|Médio"
      ],
      [
        "Corinthians",
        "Memphis Depay|Países Baixos|Avançado",
        "Yuri Alberto|Brasil|Avançado"
      ],
      [
        "São Paulo",
        "Lucas Moura|Brasil|Médio"
      ],
      [
        "Santos",
        "Neymar|Brasil|Avançado"
      ]
    ]
  ],
  [
    "Premier League",
    "Inglaterra",
    [
      [
        "Arsenal",
        "Bukayo Saka|Inglaterra|Avançado"
      ],
      [
        "Chelsea",
        "Cole Palmer|Inglaterra|Médio"
      ],
      [
        "Liverpool",
        "Mohamed Salah|Egito|Avançado"
      ],
      [
        "Manchester City",
        "Erling Haaland|Noruega|Avançado"
      ],
      [
        "Manchester United",
        "Bruno Fernandes|Portugal|Médio"
      ],
      [
        "Tottenham",
        "Cristian Romero|Argentina|Defesa"
      ]
    ]
  ],
  [
    "La Liga",
    "Espanha",
    [
      [
        "Real Madrid",
        "Kylian Mbappé|França|Avançado"
      ],
      [
        "Barcelona",
        "Lamine Yamal|Espanha|Avançado"
      ],
      [
        "Atlético Madrid",
        "Julián Álvarez|Argentina|Avançado"
      ],
      [
        "Athletic Club",
        "Nico Williams|Espanha|Avançado"
      ],
      [
        "Real Sociedad",
        "Mikel Oyarzabal|Espanha|Avançado"
      ]
    ]
  ],
  [
    "Serie A",
    "Itália",
    [
      [
        "Inter",
        "Lautaro Martínez|Argentina|Avançado"
      ],
      [
        "Milan",
        "Rafael Leão|Portugal|Avançado"
      ],
      [
        "Juventus",
        "Kenan Yıldız|Turquia|Avançado"
      ],
      [
        "Napoli",
        "Stanislav Lobotka|Eslováquia|Médio"
      ],
      [
        "Roma",
        "Paulo Dybala|Argentina|Avançado"
      ]
    ]
  ],
  [
    "Ligue 1",
    "França",
    [
      [
        "PSG",
        "Vitinha|Portugal|Médio"
      ],
      [
        "Marseille",
        "Mason Greenwood|Inglaterra|Avançado"
      ],
      [
        "Monaco",
        "Aleksandr Golovin|Rússia|Médio"
      ],
      [
        "Lyon",
        "Corentin Tolisso|França|Médio"
      ]
    ]
  ],
  [
    "Bundesliga",
    "Alemanha",
    [
      [
        "Bayern München",
        "Michael Olise|França|Avançado",
        "Harry Kane|Inglaterra|Avançado"
      ],
      [
        "Borussia Dortmund",
        "Gregor Kobel|Suíça|Guarda-redes"
      ],
      [
        "Bayer Leverkusen",
        "Patrik Schick|Chéquia|Avançado"
      ],
      [
        "RB Leipzig",
        "David Raum|Alemanha|Defesa"
      ]
    ]
  ]
];
export const clubs = groups.flatMap(([league,country,teams]) => teams.map(([club]) => ({club,league,country})));
export const players = groups.flatMap(([league,country,teams]) => teams.flatMap(([club,...roster]) => roster.map(entry => { const [name,nationality,position]=entry.split('|'); return {name,nationality,position,club,league}; })));
