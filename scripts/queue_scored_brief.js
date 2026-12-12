// scripts/queue_scored_brief.js — Generates Dynamic, Boilerplate-Free Scored Briefs Into news-queue.json & subdomain-queue.json
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

const DIPLOMAN_TIMES_URL = "https://www.diplomantimes.com";
const GOVERNANCE_SUBDOMAIN_URL = "https://governancescore.diplomantimes.com";
const GOVERNANCE_POLICY_TRACKER_URL = "https://governancescore.diplomantimes.com/p/daily-policy-tracker.html";
const GOVERNANCE_MACRO_TERMINAL_URL = "https://governancescore.diplomantimes.com/p/daily-macro-intelligence-terminal.html";

const FOOTBALL_REPO_RAW_BASE = "https://raw.githubusercontent.com/tennittes/diploman-football-tally/main";
const FOOTBALL_FALLBACK_BANNER =
  "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiEjynaVCtt3sYwWSMmZt6p3IJG5W9t1DwrfmFCawdojeihYVuNN75wZymwVLZ_fx6Ampvi6r7j1xQ1IhAkOcdfl4BrGf6Bs6xi_hkvmR6nHQXbr7KQyHbooyUOXqNW_TrZZiAkz5iSFglPx0irzR23AoBeG0Ren9o1ZV9GlRTNSYJqRcvaBHom2hXhvTM/s1080/Diploman%20Football%20Stats%20Logo.png";
const GOVERNANCE_FALLBACK_BANNER =
  "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjgzwOe8R8Ri1Ytj0gjjcId86U5mspgOT5Tm0049oXbgXscatcaWmvIMgd0KAk8TiysoiF616VHnrZqr_tJhOTbhjCZLIXZkmOOvUTLXJwTWQuIN8DbK1COLgyQMgIbOhkHgBcXvhlefK_oXen8TEyexTXhig9UDAZ1NZBk8th2KE2emAKl4v4VbZUt7LM/s600-rw/Lagos%20Governor%20Babajide%20Sanwo%20Olu.png";

const CARD_WIDTH = 1200;
const CARD_HEIGHT = 600;

const VERTICAL_SCHEDULE_CONFIG = {
  footballtally: {
    prefix: "scored-ftb",
    publishAfterTimeUtc: "08:00:00.000Z",
    windowUtc: "08:00-08:59 UTC",
    windowWat: "09:00-09:59 WAT"
  },
  policingintel: {
    prefix: "scored-pol",
    publishAfterTimeUtc: "09:00:00.000Z",
    windowUtc: "09:00-09:59 UTC",
    windowWat: "10:00-10:59 WAT"
  },
  governancescore: {
    prefix: "scored-gov",
    publishAfterTimeUtc: "10:00:00.000Z",
    windowUtc: "10:00-10:59 UTC",
    windowWat: "11:00-11:59 WAT"
  }
};

const SUBDOMAIN_SCHEDULE_CONFIG = {
  footballtally: {
    prefix: "sub-ftb",
    publishAfterTimeUtc: "05:00:00.000Z",
    windowUtc: "05:00-05:59 UTC",
    windowWat: "06:00-06:59 WAT",
    domain: "https://footballtally.diplomantimes.com"
  },
  policingintel: {
    prefix: "sub-pol",
    publishAfterTimeUtc: "06:00:00.000Z",
    windowUtc: "06:00-06:59 UTC",
    windowWat: "07:00-07:59 WAT",
    domain: "https://policingintel.diplomantimes.com"
  },
  governancescore: {
    prefix: "sub-gov",
    publishAfterTimeUtc: "07:00:00.000Z",
    windowUtc: "07:00-07:59 UTC",
    windowWat: "08:00-08:59 WAT",
    domain: GOVERNANCE_SUBDOMAIN_URL
  }
};

const ZONE_BY_STATE = {
  "abia": "SE", "adamawa": "NE", "akwa ibom": "SS", "anambra": "SE",
  "bauchi": "NE", "bayelsa": "SS", "benue": "NC", "borno": "NE",
  "cross river": "SS", "delta": "SS", "ebonyi": "SE", "edo": "SS",
  "ekiti": "SW", "enugu": "SE", "fct": "NC", "fct abuja": "NC", "abuja": "NC",
  "gombe": "NE", "imo": "SE", "jigawa": "NW", "kaduna": "NW", "kano": "NW",
  "katsina": "NW", "kebbi": "NW", "kogi": "NC", "kwara": "NC",
  "lagos": "SW", "nasarawa": "NC", "niger": "NC", "ogun": "SW",
  "ondo": "SW", "osun": "SW", "oyo": "SW", "plateau": "NC",
  "rivers": "SS", "sokoto": "NW", "taraba": "NE", "yobe": "NE",
  "zamfara": "NW"
};

const ZONE_LABELS = {
  SW: "South-West",
  SS: "South-South",
  SE: "South-East",
  NC: "North-Central",
  NE: "North-East",
  NW: "North-West"
};

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
];

const SOCIAL_EXCERPT_CTA = {
  governancescore: "Read the full 37-jurisdiction brief:",
  policingintel: "Read the full 37-jurisdiction brief:",
  footballtally: "Read the full multi-league telemetry brief:"
};

const GOVERNORS_FALLBACK_REGISTRY = {
  "Abia": { executive: "Alex Otti", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEijKmaCDTiHHUgCMT4i9UHHLS_lrcUkbAbRB0uQzGKyyLGckoqIyLjnkxVFhbvSxmLehFVcb_Cy5Nnt1VElwogmCrY72F09D5vqbgM0Whps4Pu9cs7_9u2utpL0g4BmTFRKh3XmTZs9bxEsxLXgfwq6gqLDyD9yaHit2AyUcYey1k-ap-cHDcoPXwUaeYU/s720-rw/Abia%20Governor%20Alex%20Otti.png", alt: "Abia State Governor Alex Otti", aria_label: "Abia State Governor Alex Otti Governance Policy Intelligence" },
  "Adamawa": { executive: "Ahmadu Fintiri", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhOKjXmvms33bDc8uGMWrU7M3PEPx2Ycwu0pUBTFji6lNMB7jA3YA_-8l4JElP5uB-HXQaaUH0Vcrtzvym0eqodwW8Mz6nAT2BlrKWj90LWsRw4hRhLN-cBBjapKfcwOu1RKijFZ2JP3vFnWXIBVdk5Vpk9keirDLgy23bAAa9ZfEBtUsc-rM-SZWIR8XA/s720-rw/Adamawa%20State%20Governor%20Ahmadu%20Fintiri.png", alt: "Adamawa State Governor Ahmadu Fintiri", aria_label: "Adamawa State Governor Ahmadu Fintiri Governance Policy Intelligence" },
  "Akwa Ibom": { executive: "Umo Eno", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgl_-Yt0uNjH04EWAb2Sz8XBRMTpYCH7AKlcsJ1HT1oW-YNDJOqoy192NoIjclMIXO0d5dg4Lmj4dxsNBQpCI0_HlpG6xb9yHdEPuxvivMTmZiFnd7wE3n8bxmIkQfGsF20c_b7koMzJdaOduuKWfVY3awZmQ4qIF1EO-ZIJtPMyrh38ZI2tBoy9X9s2Gg/s720-rw/Akwa%20Ibom%20State%20Governor%20Umo%20Eno.png", alt: "Akwa Ibom State Governor Umo Eno", aria_label: "Akwa Ibom State Governor Umo Eno Governance Policy Intelligence" },
  "Anambra": { executive: "Charles Soludo", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhklrOSARaF_A4Y9DUq7G68CdL6qSber8WcmuueulT2Ot6ndWTxeFTQjnuWkb30lMeriSlUaQDSzjmTzyrxpWJv-YZDyUoV-QTmTjacXndg5p9C-rNZ1D2O1JTL_wvv8B6bwU5DeCHDln0JmyhYLOnDTBetYhZ0bcwN1t5hPbJLKj4EVK1TOAnuD9a9k-k/s720-rw/Anambra%20Governor%20Charles%20Soludo.png", alt: "Anambra State Governor Charles Soludo", aria_label: "Anambra State Governor Charles Soludo Governance Policy Intelligence" },
  "Bauchi": { executive: "Bala Mohammed", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEicYq33qWi8NQ8pa6ARwad1-oY5-kOTAUrSXNHr-5hz4_WF9afYEs-gxX-a1fTSXZBoXxO7vA7m2lSkAqvxtcRFByxFexEblb2bqrpliI97zLgbHWQ1aP_DMle0ciLUOijT2Ht8cdZ-NuCbaaNJNu9qABe6PlWfiRp4eo0Gnc3iyJ884tBGIoh5vV6WtEM/s720-rw/Bauchi%20State%20Governor%20Bala%20Mohammed.png", alt: "Bauchi State Governor Bala Mohammed", aria_label: "Bauchi State Governor Bala Mohammed Governance Policy Intelligence" },
  "Bayelsa": { executive: "Douye Diri", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhCnivVWYU9mzgfbcLJutIDGds9YNwICuqMgbEUbxTm-WyblBrS-TmnY9DjRm3DHOv8QF2lIvAarHGNf4YDFSrM9uoQwagE-_s2H4wMfP8kSC4Nk29QyjMLmSkzFmUKOaEdAGrvtb7udUR3K_4-5emFT6oiBRYXADBinTqwxFvKuX0_YQFZtdgXhrNxBEU/s720-rw/Bayelsa%20Governor%20Douye%20Diri.png", alt: "Bayelsa State Governor Douye Diri", aria_label: "Bayelsa State Governor Douye Diri Governance Policy Intelligence" },
  "Benue": { executive: "Hyacinth Alia", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiSNiZA5MQbYNGJ_PhFDkW6W4IWibRRngkeWe_IhE_idObXcQyHLqMju4tBpwmFueC0_sBOfvJqRInndyiv30t9-fGXyhwB-y68BRZ1EgT_F7Uo2WF1QouZy3UZIHqy1a_HTDsdImnRac9SeYhKryFdcVilClksdyLj7KOtJodlYlQ-L3ER0da0zSdtCkw/s720-rw/Benue%20Governor%20Hyacinth%20Alia.png", alt: "Benue State Governor Hyacinth Alia", aria_label: "Benue State Governor Hyacinth Alia Governance Policy Intelligence" },
  "Borno": { executive: "Baba Gana Zulum", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEieD6TWewOrrYUvQgFe2hdjPQR6Z90v-eTIXZkDJQX1IXMWhRIIn7MGhSnExaEOD8B90vnvvD6rUpLXh5KUl4bTWnINoIitd2KaEOZNbuRLQm4iWKCSrluwAjBaXfPPdWy-c_uqSmtVZDccf5C7et_JsCsP9yqbyG943hdTIX2Ah8ZCFSATk-DAsYhqedg/s720-rw/Borno%20State%20Governor%20Baba%20Gana%20Zulum.png", alt: "Borno State Governor Baba Gana Zulum", aria_label: "Borno State Governor Baba Gana Zulum Governance Policy Intelligence" },
  "Cross River": { executive: "Bassey Otu", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEir7FLPcG_9wgXy8L16EBeqefYFZfRHVwtGcZ2GXflPLHrxd7rPk0ZzRjjhR_lhUknzjHLwFgwd8WCfcEGQr_tnwlAZDUaGzp2Vbea1xllCw0O9RI-ojlqFTNZg5gvlIWiCVR419wwsivUXHNq-tC7dclpappSKo2sPPz0CKBuLPVoDon-hDZIkFDOd9-E/s720-rw/Cross%20River%20Governor%20Bassey%20Otu.png", alt: "Cross River State Governor Bassey Otu", aria_label: "Cross River State Governor Bassey Otu Governance Policy Intelligence" },
  "Delta": { executive: "Sheriff Oborevwori", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhw4j3y3DLHRCc0HH6u72Qt4muWoo3n1aAgPCs-0Ci-PbKQPpwCseTT4unxZRm8pDqZtsS1j98vNj5Fp75Z8kedCJNudqKUf6GCzAj7DhmqFOiWNz_oIg8zPNoj_rkB2m9HR3jzxfAIpW-kw5K8cmm12iZlulaPN2laBaMQrMPZ4ZPaVZkBb63FiacK7Wo/s720-rw/Delta%20Governor%20Sherrif%20Oborevwori.png", alt: "Delta State Governor Sheriff Oborevwori", aria_label: "Delta State Governor Sheriff Oborevwori Governance Policy Intelligence" },
  "Ebonyi": { executive: "Francis Nwifuru", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjjWrP13HY8FiOYgs6C5ktYxw_XXLoCyoPy-39eYFSxOwlN4O1uJMSp5y3QrAd1FqNn287YtAJKQaGnzg7vIo8LTCQMdJKhbGxiGvI0-XQ0Xt1mQPa4FsUJbG19egl5t12WqkF709-JVdszgX5QvwzUx9U_-ZvTEzPPh_UtBIMcCu8KjSmMG4jMPRm_5OY/s720-rw/Ebonyi%20Governor%20Francis%20Nwifuru.png", alt: "Ebonyi State Governor Francis Nwifuru", aria_label: "Ebonyi State Governor Francis Nwifuru Governance Policy Intelligence" },
  "Edo": { executive: "Monday Okpebholo", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiMsrlznhhYXvck8rLEAURZpDORLZnV-q_zcMm0FzkS2LdN8IZs-kn9rNrMgkzcMPT9ndZWM9VQZY80Wi2zlkmkgrHWYHwkJs26k93uV3o8WxOEqe4NUfMRCQMSiEVyHXvTUHiNFxJ56cC5ealP4QwMJ3GuZ96I1vQIcSoUH62stZzB92lrBqHta74vCeE/s720-rw/Edo%20Governor%20Monday%20Okpebholo.png", alt: "Edo State Governor Monday Okpebholo", aria_label: "Edo State Governor Monday Okpebholo Governance Policy Intelligence" },
  "Ekiti": { executive: "Abiodun Oyebanji", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiPO14yrwsZesldpjP__gZNhedpZKTtukuQgGr3jj1X3et_u1Tn3qDTyQk9s59b0N4d8qStFW8JjoI6agzqmG0mXHdDbimnZmyiexr34idp4-spzppVzM0BK6AAJIGSanRHaeHU_D0Lc0zkJZji1ahhyFBknvzvvuv7dTvD3Zg50MW4EnjbI9B2Nz9zDHo/s720-rw/Ekiti%20State%20Governor%20Biodun%20Abayomi%20Oyebanji.png", alt: "Ekiti State Governor Biodun Abayomi Oyebanji", aria_label: "Ekiti State Governor Biodun Abayomi Oyebanji Governance Policy Intelligence" },
  "Enugu": { executive: "Peter Mbah", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhwLUbuBD3-hkJCn6_INmwCMTvxfw_zDtqGD2TgLP68m6-diDFGUjliNe8S-xhVzs9laD6u6MEsjTpNM7YxjVUIoUYWoze8LIOD4GFD6VyJorokq8puxyP-ujGsIFlB17kH6qWRlB130nCoZyYMboCe42mvDRY3dw6qyP-PkGc7pi7W0Z22uh9jRmN7bD0/s720-rw/Enugu%20Governor%20Peter%20Mbah.png", alt: "Enugu State Governor Peter Mbah", aria_label: "Enugu State Governor Peter Mbah Governance Policy Intelligence" },
  "FCT Abuja": { executive: "Nyesom Wike", title: "Minister", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhzKLg29dOThchGH17ZyPHNeF80jUvHP_uILXBstkHaCuy1huw0i_1mDUU-mXNzk9gjRppE9oV85aGSqm2JBWO8O1JV-EknAQfx4YL7ToDJ2iwV0v-AZlA2w6PpoutHgnsnBOBSGjBgityBkg-L7rDrredNba2APoMc7bQrqCcb9LhQm-MOfe76bVQ7V2I/s720-rw/FCT%20Abuja%20Minister%20Nyesom%20Wike.png", alt: "FCT Abuja Minister Nyesom Wike", aria_label: "FCT Abuja Minister Nyesom Wike Governance Policy Intelligence" },
  "Gombe": { executive: "Inuwa Yahaya", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhtwz54Ar4KrGnWUEVih1PInEJ7J9bhfHNuPO-xEqWeNXMs6sElZkcYmzMuC7USlx4JaYqe68lVyk5yLaM0J8fGu_YOlrUdoy6tRor6X5-3Pj9txu4kP4UYd32TJdFv4cC7DUBlU7IprDzZFCSFmXXtU0_BCs5XdQuGe4svuiGRvC2Zg7wQO1ypbwKGTPM/s720-rw/Gombe%20Governor%20Inuwa%20Yahaya.png", alt: "Gombe State Governor Muhammad Inuwa Yahaya", aria_label: "Gombe State Governor Muhammad Inuwa Yahaya Governance Policy Intelligence" },
  "Imo": { executive: "Hope Uzodinma", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhHDpFsD7IlkKTJZENx1UvKt8ePmzns0Rvbwv7pc70Gv82lib_C5JK8C6eDs1UznG02TWUJdU64IW1wOfBVLKpu4Xqf44YW3Dcyj1oeYSdxfmhJLXC5rsJBe7Uyc9uN_MfUQ9L_mGN4OCUXcaWm5HuWsqkg7H3E0TrbiRosCVZaj33D8N5f0R2P8kHqw0c/s720-rw/Imo%20Governor%20Hope%20Uzodinma.png", alt: "Imo State Governor Hope Uzodinma", aria_label: "Imo State Governor Hope Uzodinma Governance Policy Intelligence" },
  "Jigawa": { executive: "Umar Namadi", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhi4vyH_pjdRYzsTbZgLwz93SPvmhy-ErQDLrEbWzS0FiTK_7f1axS-tc4-bsF6VXIeeRctKEqRnU-queC2CO__5TldGKKPkUNIFbRuW1lMKmxP1cr9X8mNivTsUIyTUvx7fm3nk8V04_uklwN2gqNv_QDRMIRmz9QoiSdwNKxr50y82oIosd5hXxZ_MDY/s720-rw/Jigawa%20Umar%20Namadi.png", alt: "Jigawa State Governor Umar Namadi", aria_label: "Jigawa State Governor Umar Namadi Governance Policy Intelligence" },
  "Kaduna": { executive: "Uba Sani", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgJN5KUFBjpRZbYP4hdIdD7ZAui1Roi-hELC_xBitASusSsFaP1_e1C1DQ_i5n6S2HAkdRRcg0sHNXUxf6Cwr9G-vDk_WEti3Qf8lD5DvdncV2P0RYg5t3IRTZTH-I-PSR17twsGnRy7ycpmBtSkbg4vZqk2YcK66KNgMuuoUkGFzY8paz_fMIPXi6ppYY/s720-rw/Kaduna%20Governor%20Uba%20Sani.png", alt: "Kaduna State Governor Uba Sani", aria_label: "Kaduna State Governor Uba Sani Governance Policy Intelligence" },
  "Kano": { executive: "Abba Yusuf", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEh1iNxaqXx532aosxAIZ5LSGsFXW2MRe4T7DAWolfMZIW5OOxvHN-cm7Q6tNxJjKaNndXKkZgeFLEi3uLdsffHkOolgSUOqewqyhJg2C61BSXGIxThmmmreCdsn9f8_6Xf_jq6LkcA1n8-VE4Xy138S2mJ_4D9OWfLtsgl1WNzRBU9cp1pBEmvhFm5ixDE/s720-rw/Kano%20State%20Governor%20Abba%20Kabir%20Yusuf.png", alt: "Kano State Governor Abba Kabir Yusuf", aria_label: "Kano State Governor Abba Kabir Yusuf Governance Policy Intelligence" },
  "Katsina": { executive: "Dikko Radda", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjefCGdm-9Tnb3pMytIBJKXfF6P8o7Euq91ArKSA9JWrU7AL-PpXr6aPpao7gaRyLO8_zpNxcT9IfBzYuLeb9pVJvI3gKxvoyrSkbkLcdY4gnKyo5Hovd1cMCxJ9l90Cfc-8kcwn4isgZICSl0I4YzFGdXzcPjNheZvYbJSChJItWvNwfGM_QkHJLTPp-I/s720-rw/Katsina%20Governor%20Dikko%20Radda.png", alt: "Katsina State Governor Dikko Radda", aria_label: "Katsina State Governor Dikko Radda Governance Policy Intelligence" },
  "Kebbi": { executive: "Nasir Idris", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhFFc53wj-ON1Q6z7z0zwxYTC7B68aUDRxyrpbcumDWxbyblAjEXDMOLF8aVjdbkYc43_44hOfydC2TwZVwTTCwIutnXI3nlI6Epm8dOMmdKXWTHZOvKlbaeg4kqTw-aC0_bytjtiHUrKV-3V1aj1Uew3l85nY6UJPlyCHQnTgsvmjWh9m4tdPDUHgw1nw/s720-rw/Kebbi%20Governor%20Nasir%20Idris.png", alt: "Kebbi State Governor Nasir Idris", aria_label: "Kebbi State Governor Nasir Idris Governance Policy Intelligence" },
  "Kogi": { executive: "Usman Ododo", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgO6r_42ejZEvO8WnOxlLE4JVc-i1fa0jmlYtPPl8q8xx5HPHWwJWXEma7czr6RXEN8Hng_tJnqdkCUF_N4R02IQqVLH2k_X_QKUvLAgT0KJsHwgfy9YKhrHigPW_7T275TwPIg5FiRX71d9cZ6K3c-IZ69zC6emhG7O24ggUkKE_OBUks_uAjowvY6pbU/s720-rw/Kogi%20Governor%20Usman%20Ododo.png", alt: "Kogi State Governor Usman Ododo", aria_label: "Kogi State Governor Usman Ododo Governance Policy Intelligence" },
  "Kwara": { executive: "Abdulrahman Abdulrazaq", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjRxT5jgdkD7MwSl8fuDPu17-zixqirr3ezHBSynXrCzggAxDhIcCLAwRlc1Byq8T1lB3Vxn-k6Pzyy0vuZYW36ELq5Lv5maQKckydOtgHzd2hQUs6Zvkd68hLEeGUsvK_u-StWY8z0pEV6i3OVDnyyXC1pN9GT-7uccYnenQAGtsJFG9wiKFMub2c-gdE/s720-rw/Kwara%20Governor%20Abdulrahman%20Abdulrazaq.png", alt: "Kwara State Governor Abdulrahman Abdulrazaq", aria_label: "Kwara State Governor Abdulrahman Abdulrazaq Governance Policy Intelligence" },
  "Lagos": { executive: "Babajide Sanwo Olu", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjgzwOe8R8Ri1Ytj0gjjcId86U5mspgOT5Tm0049oXbgXscatcaWmvIMgd0KAk8TiysoiF616VHnrZqr_tJhOTbhjCZLIXZkmOOvUTLXJwTWQuIN8DbK1COLgyQMgIbOhkHgBcXvhlefK_oXen8TEyexTXhig9UDAZ1NZBk8th2KE2emAKl4v4VbZUt7LM/s600-rw/Lagos%20Governor%20Babajide%20Sanwo%20Olu.png", alt: "Lagos State Governor Babajide Sanwo Olu", aria_label: "Lagos State Governor Babajide Sanwo Olu Governance Policy Intelligence" },
  "Nasarawa": { executive: "Abdullahi Sule", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEj31KLPyPzh_lBAsZyUpevZrEGQjlXwKpiHb44w1f0-_X4j_vNMNK6yNbFlATNs7BP34WR7khCrwkoh2UZqe76s3FyTkRp4LErs8G-VJcT5JSXIYtz1sjhsy0OgvWyiHr8XKfNfuFD6IOvXo-KPTN96b_qYGdTExJnqGNLYkmjkpxUSVB7j7Bd16P-tH6g/s720-rw/Nasarawa%20State%20Governor%20Abdulahi%20Sule.png", alt: "Nasarawa State Governor Abdullahi Sule", aria_label: "Nasarawa State Governor Abdullahi Sule Governance Policy Intelligence" },
  "Niger": { executive: "Muhammed Bago", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEj0LjubwLZRRT_p-4ysuyMU97oBaWoquZpM8blrHrC1lJzmRl_bbukOnO96OhVcUyS0Ng-KVL2InkdgpbnZ02_BDdSal_jLhyphenhyphenuwwRYyeZGiZkV1o6T1eQAXFWLP2bBQ94aestWo5mCDBLRMJCNZGz_qGEsjUkAOFGQhjRPF2-bB_0LRDASCRgUzvwdXtw0/s720-rw/Niger%20Governor%20Muhammed%20Bago.png", alt: "Niger State Governor Muhammed Bago", aria_label: "Niger State Governor Muhammed Bago Governance Policy Intelligence" },
  "Ogun": { executive: "Dapo Abiodun", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEj_VK3P3e9LBFj37Bj7hQtDYDDvyxhwSx6qBoV3_33Qh5npkQD8Jn5vMbbByot7yyy3Qfwn1c7X9aAS0hpcYuDTsp8DwYAlDbOEZ0R0VTGb056An9P1nbOn29O5-b8mhmJD9NvwvDGi33EEVH_uKANbXxEGRtWrq9vF6mdHLMt_ojIpIPP-WgKO0IjpYhQ/s720-rw/Ogun%20Governor%20Dapo%20Abiodun.png", alt: "Ogun State Governor Dapo Abiodun", aria_label: "Ogun State Governor Dapo Abiodun Governance Policy Intelligence" },
  "Ondo": { executive: "Lucky Aiyedatiwa", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiX_b9fvfq3GLJtq0IbCfR3k2fMmF7w-jpNN9zWWuaD4AR_ie_ItyvNxtUw3_n_RgaMPnTH0f5EFpIGWRHr7DjNFtEafS54rxkRa3ePkr8CW4UmHb-9ee-6zZ4lcxJD0b_0UImEbdO3KeZp2WBjFQFbWdnaKUxWS1YKyyZhyYm6JCcWHZNCeFQpK9LYWPs/s720-rw/Ondo%20Governor%20Lucky%20Aiyedatiwa.png", alt: "Ondo State Governor Lucky Aiyedatiwa", aria_label: "Ondo State Governor Lucky Aiyedatiwa Governance Policy Intelligence" },
  "Osun": { executive: "Ademola Adeleke", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEh_QmCyQnk678reIZwUZ6PQ3tfbtPfBwm00BoSrh3Z21Sy-EmeTj6_2EyhUkH8lsAaB8yS5902ljRiMW0kW44eiAtVgh-VsyWvnVTduWcH3e1tm62Fp6HQSZ44Mw1NS925VhOLH2jcEpccch9xk_6pPNW0zht-u1fyCUEbxNOsqVJjd5frfGQHIi3OM2tw/s720-rw/Osun%20Governor%20Ademola%20Adeleke.png", alt: "Osun State Governor Ademola Adeleke", aria_label: "Osun State Governor Ademola Adeleke Governance Policy Intelligence" },
  "Oyo": { executive: "Seyi Makinde", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEj4pXNl86ijCpDqAzpu0itggG5S9Sou3C8HXi9ByUnC1TIfKbT1h5up6RBWI-eZ_4qLJR_LMguEfWmVYmA9j9XCfvSgB7Uls9nTSAXzOkhAxMRQhFB7AxI4xY7gThBYKTQnxogW5R1toWQn-vptPFQVcl_0R1skFq73iaHXjYsmnuiKQ4-CAaKjXHUjLhs/s720-rw/Oyo%20Governor%20Seyi%20Makinde.png", alt: "Oyo State Governor Seyi Makinde", aria_label: "Oyo State Governor Seyi Makinde Governance Policy Intelligence" },
  "Plateau": { executive: "Caleb Mutfwang", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgwV5ZIAkctqWcd7_WB2I9PXQMjgS5g-ZGRSN8YqA5jrEfc3fyTNrGr4zvuKL1fcHYW7Xo3IFzn_56K46KUKwBqgIRt7IACESbvtO3j7QQMeGIcyHO6-rkpt8djS0AfBLg81oQwqRwFYThhCBIarOae7nPgkmi1QMRLUbU3VGvWlwk-8ImHOUmTxxmymb8/s720-rw/Plateau%20Governor%20Caleb%20Muftwang.png", alt: "Plateau State Governor Caleb Mutfwang", aria_label: "Plateau State Governor Caleb Mutfwang Governance Policy Intelligence" },
  "Rivers": { executive: "Siminalayi Fubara", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhozVMX5MzpbTU68M3moWVd13xaKRozEEn5QWpYvEtyNsQb5Hmp-BwzGA71cqfiomac22zHgVxL8GdcaWFOi_MoyxSNvcPG4jYdQc6H3LDxm5cFhIKNgQOXngbPlMvUsgL2cHqMGgKOUbxgbBlsgmLflXysKJh8aZV8hzaO2kUcWCXV1pDKyfbUA0xqK8Y/s720-rw/Rivers%20Governor%20Sim%20Fubara.png", alt: "Rivers State Governor Siminalayi Fubara", aria_label: "Rivers State Governor Siminalayi Fubara Governance Policy Intelligence" },
  "Sokoto": { executive: "Ahmad Aliyu", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEh2ZlIhljTRYxq5dJ0RFTixyWxs0g0D9G5iAX3e-_lqwUVTB4HPZaJWB4k7Aq-jW8bBe8pYtvnKfsTKYS7Xc19ndaHJBe2b61TCnPoxFu4DObd5yZKnoPINQ6PRXV01hRkteXrpUZl8jbDRQGrbftrCedx2M3nfJs3W2-1H6rEp-9jASqziJmuBDLRdVyw/s720-rw/Sokoto%20State%20Governor%20Ahmad%20Aliyu%20Sokoto.png", alt: "Sokoto State Governor Ahmad Aliyu Sokoto", aria_label: "Sokoto State Governor Ahmad Aliyu Sokoto Governance Policy Intelligence" },
  "Taraba": { executive: "Agbu Kefas", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiq1y-GRqgK5mklIjamSVZhyyt6xrRJc0ipXEYz4NVIpA8s-zzSB2MTJRAUZ_szdTqkaHHfSPeKpBB9raeQSriWjdg51iI8wKWH1JQx7pV9ax0gcS4jx_8f6Q3GY59tu005OzkoKJeIIcUOYb53QfNJvQf4TB222x_org1QUusxJ2PmJPZwKybLbKPxh2Y/s720-rw/Taraba%20Governor%20Agbu%20Kefas.png", alt: "Taraba State Governor Agbu Kefas", aria_label: "Taraba State Governor Agbu Kefas Governance Policy Intelligence" },
  "Yobe": { executive: "Mai Mala Buni", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjH-lX5m52DZ911ry3KoLhOv5K5pfdrbXB7maVBnBIv9FGhzuyGTLxzTzdZwgE0o6dimxLJn7eIpwIx6bJ3uv0G7C-I2nfQnN4SjWfa14NCofXctUuuqRrkndrgyBuC02tTBVe-vtNanp3orYwXsf9toLO0ybPdhYRA8ww04UR98y6O6mNQ6brvvnTkG5o/s720-rw/Yobe%20Governor%20Mai%20Mala%20Buni.png", alt: "Yobe State Governor Mai Mala Buni", aria_label: "Yobe State Governor Mai Mala Buni Governance Policy Intelligence" },
  "Zamfara": { executive: "Dauda Lawal", title: "Governor", src: "https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEgtqegNXldJWs-J_jK5bvGRCYTWEbAsHXHJJ3TMuJvHB_MjY8Je-LWpCzY_gG_Q7rqxyMva1D7BoQhu_6aWP1kfDLz5QW3ylD5XBVmqxK-6yQJbNBpLmH6BbpfeoT80UP1_XOXC3ZkPS3IO4ao6sPb6qZhacAtz0095isv-YvxdBMeBbDSwa82sum0Aot0/s720-rw/Zamfara%20State%20Governor%20Dauda%20Lawal.png", alt: "Zamfara State Governor Dauda Lawal", aria_label: "Zamfara State Governor Dauda Lawal Governance Policy Intelligence" }
};

function buildSocialExcerpt({ vertical, title, summary, url }) {
  const cleanTitle = String(title || "").trim();
  const cleanSummary = String(summary || "").trim();
  const targetUrl = String(url || DIPLOMAN_TIMES_URL).trim();
  const cta = SOCIAL_EXCERPT_CTA[vertical] || "Read the full brief:";
  return [cleanTitle, cleanSummary, `${cta} ${targetUrl}`].filter(Boolean).join("\n\n");
}

function loadJson(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function saveJson(filePath, data) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + "\n", "utf8");
}

function formatDelta(val) {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n) || Math.abs(n) < 0.05) return "+0.0";
  if (n > 0) return `+${n.toFixed(1)}`;
  return n.toFixed(1);
}

function formatIntDelta(val) {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n) || n === 0) return "0";
  if (n > 0) return `+${Math.round(n)}`;
  return `${Math.round(n)}`;
}

function formatNum(val, decimals = 1) {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n)) return (0).toFixed(decimals);
  return n.toFixed(decimals);
}

function firstFiniteNumber(candidates, fallback = 0) {
  for (const c of candidates) {
    if (c !== null && c !== undefined && c !== "") {
      const n = Number(c);
      if (Number.isFinite(n)) return n;
    }
  }
  return fallback;
}

function formatMonthLabel(monthKey) {
  const m = /^(\d{4})-(\d{2})$/.exec(String(monthKey || "").trim());
  if (!m) return String(monthKey || "Current Month");
  const idx = parseInt(m[2], 10) - 1;
  const name = MONTH_NAMES[idx] || m[2];
  return `${name} ${m[1]}`;
}

function getIsoWeekLabel(dateStr) {
  const clean = String(dateStr || "").slice(0, 10);
  const d = new Date(`${clean}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return "Weekly";
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d - yearStart) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function escapeHtml(str) {
  const amp = String.fromCharCode(38);
  return String(str ?? "")
    .replaceAll("&", `${amp}amp;`)
    .replaceAll("<", `${amp}lt;`)
    .replaceAll(">", `${amp}gt;`)
    .replaceAll('"', `${amp}quot;`)
    .replaceAll("'", `${amp}#39;`);
}

function formatList(items, formatter, conjunction = "and") {
  const list = Array.isArray(items) ? items.filter(Boolean) : [];
  if (list.length === 0) return "";
  const formatted = list.map((item, idx) => formatter(item, idx));
  if (formatted.length === 1) return formatted[0];
  if (formatted.length === 2) return `${formatted[0]} ${conjunction} ${formatted[1]}`;
  return `${formatted.slice(0, -1).join(", ")}, ${conjunction} ${formatted[formatted.length - 1]}`;
}

function pickCardVariantIndex(dateStr, angleId) {
  const dayNum = Number(String(dateStr || "").replace(/-/g, ""));
  const angleNum = Number(angleId || 1);
  if (Number.isFinite(dayNum) && dayNum > 0) {
    return (dayNum + (Number.isFinite(angleNum) ? angleNum : 0)) % 5;
  }
  return (Number.isFinite(angleNum) ? angleNum : 0) % 5;
}

function normalizeUtcDate(dateStr, fallbackDate) {
  const raw = String(dateStr || "").trim().slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  return fallbackDate;
}

function getVerticalSchedule(vertical) {
  const key = String(vertical || "").toLowerCase();
  return (
    VERTICAL_SCHEDULE_CONFIG[key] || {
      prefix: `scored-${key || "item"}`,
      publishAfterTimeUtc: "00:00:00.000Z",
      windowUtc: "00:00-23:59 UTC",
      windowWat: "01:00-00:59 WAT"
    }
  );
}

function resolveScheduleFields(runDateUtc, vertical, nowIso = new Date().toISOString()) {
  const todayUtc = nowIso.slice(0, 10);
  const targetDate = normalizeUtcDate(runDateUtc, todayUtc);
  const isDue = targetDate <= todayUtc;
  const sched = getVerticalSchedule(vertical);

  return {
    run_date_utc: targetDate,
    status: isDue ? "queued" : "scheduled_future",
    queued_at_utc: isDue ? nowIso : null,
    publish_after_utc: `${targetDate}T${sched.publishAfterTimeUtc}`,
    publish_window_utc: sched.windowUtc,
    publish_window_wat: sched.windowWat,
    prepared_at_utc: nowIso
  };
}

function resolveSubdomainScheduleFields(runDateUtc, vertical, nowIso = new Date().toISOString()) {
  const todayUtc = nowIso.slice(0, 10);
  const targetDate = normalizeUtcDate(runDateUtc, todayUtc);
  const isDue = targetDate <= todayUtc;
  const key = String(vertical || "").toLowerCase();
  const sched =
    SUBDOMAIN_SCHEDULE_CONFIG[key] || {
      prefix: `sub-${key || "item"}`,
      publishAfterTimeUtc: "05:00:00.000Z",
      windowUtc: "05:00-05:59 UTC",
      windowWat: "06:00-06:59 WAT",
      domain: DIPLOMAN_TIMES_URL
    };
  return {
    prefix: sched.prefix,
    domain: sched.domain,
    run_date_utc: targetDate,
    status: isDue ? "queued" : "scheduled_future",
    queued_at_utc: isDue ? nowIso : null,
    publish_after_utc: `${targetDate}T${sched.publishAfterTimeUtc}`,
    publish_window_utc: sched.windowUtc,
    publish_window_wat: sched.windowWat,
    prepared_at_utc: nowIso
  };
}

function promoteDueScheduledItems(items, nowIso = new Date().toISOString(), isSubdomain = false) {
  const todayUtc = nowIso.slice(0, 10);
  return items.map((item) => {
    if (!item || item.published === true) return item;
    const itemRunDate = normalizeUtcDate(item.run_date_utc, todayUtc);
    const isDue = itemRunDate <= todayUtc;
    const sched = isSubdomain
      ? resolveSubdomainScheduleFields(itemRunDate, item.vertical, nowIso)
      : getVerticalSchedule(item.vertical);
    if (isDue && (item.status === "scheduled_future" || !item.queued_at_utc)) {
      return {
        ...item,
        status: "queued",
        queued_at_utc: nowIso,
        publish_after_utc:
          item.publish_after_utc ||
          (isSubdomain ? sched.publish_after_utc : `${itemRunDate}T${sched.publishAfterTimeUtc}`),
        publish_window_utc: item.publish_window_utc || (isSubdomain ? sched.publish_window_utc : sched.windowUtc),
        publish_window_wat: item.publish_window_wat || (isSubdomain ? sched.publish_window_wat : sched.windowWat)
      };
    }
    return item;
  });
}

function loadGovernorsRegistry(repoRoot) {
  const candidates = [
    path.join(repoRoot || ".", "governors-registry.json"),
    path.resolve("governors-registry.json"),
    path.join(__dirname, "..", "governors-registry.json")
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(p, "utf8"));
        if (parsed && typeof parsed === "object" && Object.keys(parsed).length > 0) {
          return parsed;
        }
      } catch (err) {
        console.warn(`Warning: Failed to parse ${p}: ${err.message}`);
      }
    }
  }
  return GOVERNORS_FALLBACK_REGISTRY;
}

function lookupGovernor(registry, jurisdictionName) {
  const raw = String(jurisdictionName || "").trim();
  if (!raw) return null;
  if (registry[raw]) return registry[raw];
  const lower = raw.toLowerCase();
  if (lower === "abuja" || lower === "fct" || lower === "fct abuja" || lower === "federal capital territory") {
    return registry["FCT Abuja"] || null;
  }
  const matchedKey = Object.keys(registry).find((k) => k.toLowerCase() === lower);
  return matchedKey ? registry[matchedKey] : null;
}

function resolveZone(row) {
  const rawZone = String(row.zone || row.geopolitical_zone || row.region || "").trim().toUpperCase();
  if (["SW", "SS", "SE", "NC", "NE", "NW"].includes(rawZone)) return rawZone;
  const st = String(row.entity || row.state || row.jurisdiction || "")
    .toLowerCase()
    .replace(/\b(state|of|the)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return ZONE_BY_STATE[st] || "NC";
}

function computeZoneStats(records, opts) {
  const buckets = {
    SW: { primary: [], secondary: [], leader: null, leaderScore: -999 },
    SS: { primary: [], secondary: [], leader: null, leaderScore: -999 },
    SE: { primary: [], secondary: [], leader: null, leaderScore: -999 },
    NC: { primary: [], secondary: [], leader: null, leaderScore: -999 },
    NE: { primary: [], secondary: [], leader: null, leaderScore: -999 },
    NW: { primary: [], secondary: [], leader: null, leaderScore: -999 }
  };

  for (const row of records || []) {
    const z = resolveZone(row);
    if (!buckets[z]) continue;

    const pVal = opts.primaryKeys
      .map((k) => Number(row[k]))
      .find((v) => Number.isFinite(v));
    const sVal = opts.secondaryKeys
      .map((k) => Number(row[k]))
      .find((v) => Number.isFinite(v));

    if (Number.isFinite(pVal)) {
      buckets[z].primary.push(pVal);
      if (pVal > buckets[z].leaderScore) {
        buckets[z].leaderScore = pVal;
        buckets[z].leader = row;
      }
    }
    if (Number.isFinite(sVal)) buckets[z].secondary.push(sVal);
  }

  return Object.entries(buckets)
    .map(([zone, vals]) => {
      const pMean = vals.primary.length
        ? vals.primary.reduce((a, b) => a + b, 0) / vals.primary.length
        : 0;
      const sMean = vals.secondary.length
        ? vals.secondary.reduce((a, b) => a + b, 0) / vals.secondary.length
        : 0;
      return {
        zone,
        zoneLabel: ZONE_LABELS[zone] || zone,
        count: vals.primary.length || vals.secondary.length,
        pMean: Number(pMean.toFixed(2)),
        sMean: Number(sMean.toFixed(2)),
        leader: vals.leader,
        leaderScore: vals.leaderScore > -999 ? vals.leaderScore : 0
      };
    })
    .filter((z) => z.count > 0);
}

function buildRegionalMeanSentence(records, opts) {
  const zoneStats = computeZoneStats(records, opts);
  if (!zoneStats.length) {
    return `Subnational comparisons span all 37 ${opts.entityLabel} nationwide.`;
  }

  const byPrimary = [...zoneStats].sort((a, b) => b.pMean - a.pMean);
  const bySecondary = [...zoneStats].sort((a, b) => b.sMean - a.sMean);

  const rankedPrimaryStr = byPrimary
    .map((z) => `${z.zone} (${z.pMean.toFixed(2)} ${opts.primaryUnit})`)
    .join(", ");

  const topSecondary = bySecondary[0];
  const lowSecondary = bySecondary[bySecondary.length - 1];

  return `Regional mean ${opts.primaryUnit} averages rank ${rankedPrimaryStr}, while mean ${opts.secondaryUnit} ranges from ${topSecondary.zone} (${topSecondary.sMean.toFixed(2)} ${opts.secondaryUnit}) to ${lowSecondary.zone} (${lowSecondary.sMean.toFixed(2)} ${opts.secondaryUnit}) across all 37 ${opts.entityLabel}.`;
}

/* ===========================
   WEEKEND ROLLUP NORMALIZATION HELPERS (SATURDAY WEEKLY & SUNDAY MONTHLY)
   =========================== */
function getWeekendRollupBlock(selection, metrics, primaryKey, secondaryKey, runDateStr = "") {
  const cadenceMode = String(selection.cadence_mode || "").trim().toLowerCase();
  const role = String(selection.role || "").trim().toLowerCase();
  const summaryType = String(selection.weekend_summary_context?.summary_type || "").trim().toLowerCase();
  const angleNum = parseInt(String(selection.selected_angle_id || ""), 10);

  const parsedDate = runDateStr ? new Date(`${runDateStr}T00:00:00Z`) : null;
  const utcDay = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.getUTCDay() : -1;

  const explicitWeekday =
    cadenceMode === "weekday_active" ||
    cadenceMode === "friday_rollover_anchor" ||
    cadenceMode === "daily";

  const isSatWeekly =
    cadenceMode === "weekend_weekly_summary" ||
    role === "saturday_weekly_summary" ||
    summaryType === "weekly_ending_friday" ||
    Boolean(selection.is_saturday) ||
    (!explicitWeekday && cadenceMode !== "weekend_monthly_cumulative" && (utcDay === 6 || (angleNum >= 26 && angleNum <= 28)));

  const isSunMonthly =
    cadenceMode === "weekend_monthly_cumulative" ||
    role === "sunday_monthly_cumulative" ||
    summaryType === "monthly_cumulative_mtd" ||
    Boolean(selection.is_sunday) ||
    (!explicitWeekday && !isSatWeekly && (utcDay === 0 || (angleNum >= 29 && angleNum <= 31)));

  const rollups = (metrics && metrics.weekend_rollups) || {};
  const fallbackJurisdictions = Array.isArray(metrics.jurisdictions) ? metrics.jurisdictions : [];
  const pLower = primaryKey.toLowerCase();
  const sLower = secondaryKey.toLowerCase();

  if (isSatWeekly) {
    const weekly = rollups.weekly_summary || rollups.weekly || {};
    const rawRows = Array.isArray(weekly.rows) && weekly.rows.length > 0
      ? weekly.rows
      : Array.isArray(weekly.jurisdictions) && weekly.jurisdictions.length > 0
        ? weekly.jurisdictions
        : [];

    const endDate =
      weekly.week_ending_date ||
      selection.weekend_summary_context?.week_ending_friday ||
      selection.effective_data_date ||
      metrics.effective_data_date ||
      runDateStr;
    const startDate = weekly.week_starting_date || endDate;
    const isoWeek =
      weekly.iso_week ||
      selection.iso_week ||
      selection.weekend_summary_context?.iso_week ||
      metrics.iso_week ||
      getIsoWeekLabel(endDate);
    const daysTracked = Number(
      weekly.days_tracked ||
      rollups.days_tracked_in_week ||
      selection.weekend_summary_context?.days_tracked_in_week ||
      rawRows[0]?.days_tracked ||
      5
    );

    const normalizeWeeklyRow = (r) => {
      const entity = String(r.entity || r.state || r.jurisdiction || "Lagos").trim();
      const latestPrimary = firstFiniteNumber(
        [r.latest_primary, r[primaryKey], r[pLower], r.primary_score, r.score],
        0
      );
      const weeklyPrimaryAvg = firstFiniteNumber(
        [r.weekly_primary_avg, r[`weekly_${pLower}_avg`], r.primary_avg, r.avg_primary, latestPrimary],
        latestPrimary
      );
      const weeklyPrimaryCum = firstFiniteNumber(
        [r.weekly_primary_cumulative, r[`weekly_${pLower}_cumulative`], weeklyPrimaryAvg * daysTracked],
        weeklyPrimaryAvg * daysTracked
      );
      const weeklyPrimaryNetDelta = firstFiniteNumber(
        [r.weekly_primary_net_delta, r[`weekly_${pLower}_net_delta`], r.net_delta, r[`${primaryKey}_delta`], r[`${pLower}_delta`]],
        0
      );
      const latestSecondary = firstFiniteNumber(
        [r.latest_secondary, r[secondaryKey], r[sLower], r.secondary_score],
        0
      );
      const weeklySecondaryAvg = firstFiniteNumber(
        [r.weekly_secondary_avg, r[`weekly_${sLower}_avg`], r.secondary_avg, r.avg_secondary, latestSecondary],
        latestSecondary
      );
      const weeklySecondaryNetDelta = firstFiniteNumber(
        [r.weekly_secondary_net_delta, r[`weekly_${sLower}_net_delta`], r[`${secondaryKey}_delta`], r[`${sLower}_delta`]],
        0
      );

      return {
        entity,
        zone: resolveZone(r),
        days_tracked: Number(r.days_tracked || daysTracked),
        weekly_primary_avg: weeklyPrimaryAvg,
        weekly_primary_cumulative: weeklyPrimaryCum,
        weekly_primary_net_delta: weeklyPrimaryNetDelta,
        latest_primary: latestPrimary,
        weekly_secondary_avg: weeklySecondaryAvg,
        weekly_secondary_net_delta: weeklySecondaryNetDelta,
        latest_secondary: latestSecondary
      };
    };

    const sourceList = rawRows.length > 0 ? rawRows : fallbackJurisdictions;
    const normalizedRows = sourceList.map(normalizeWeeklyRow);

    if (normalizedRows.length === 0) {
      normalizedRows.push(
        normalizeWeeklyRow({
          entity: metrics.top_primary_entity || "Lagos",
          [primaryKey]: metrics.top_primary_score ?? 8.5,
          [secondaryKey]: 2.2
        })
      );
    }

    const byAvg = normalizedRows
      .slice()
      .sort((a, b) => Number(b.weekly_primary_avg ?? 0) - Number(a.weekly_primary_avg ?? 0));

    const byNetGain = byAvg
      .slice()
      .sort((a, b) => Number(b.weekly_primary_net_delta ?? 0) - Number(a.weekly_primary_net_delta ?? 0));
    const bySecAvg = byAvg
      .slice()
      .sort((a, b) => Number(b.weekly_secondary_avg ?? 0) - Number(a.weekly_secondary_avg ?? 0));
    const byLowSecAvg = byAvg
      .slice()
      .sort((a, b) => Number(a.weekly_secondary_avg ?? 0) - Number(b.weekly_secondary_avg ?? 0));

    return {
      isWeekendSummary: true,
      summaryKind: "weekly",
      isoWeek,
      startDate,
      endDate,
      daysTracked,
      rows: byAvg,
      top3: byAvg.slice(0, 3),
      trailing3: byAvg.slice(-3).reverse(),
      topClimber: byNetGain[0] || byAvg[0],
      secondClimber: byNetGain[1] || byAvg[1] || byAvg[0],
      topSecondary: bySecAvg[0] || byAvg[0],
      secondSecondary: bySecAvg[1] || byAvg[1] || byAvg[0],
      lowestSecondary:
        byLowSecAvg.find((r) => r.entity !== (bySecAvg[0] && bySecAvg[0].entity)) ||
        byLowSecAvg[0] ||
        byAvg[0]
    };
  }

  if (isSunMonthly) {
    const monthly = rollups.monthly_cumulative || rollups.monthly || {};
    const rawRows = Array.isArray(monthly.rows) && monthly.rows.length > 0
      ? monthly.rows
      : Array.isArray(monthly.jurisdictions) && monthly.jurisdictions.length > 0
        ? monthly.jurisdictions
        : [];

    const endDate =
      monthly.month_through_date ||
      selection.weekend_summary_context?.week_ending_friday ||
      selection.effective_data_date ||
      metrics.effective_data_date ||
      runDateStr;
    const monthKey =
      monthly.month_key ||
      selection.month_key ||
      selection.weekend_summary_context?.month_key ||
      metrics.month_key ||
      String(endDate).slice(0, 7);
    const monthLabel = formatMonthLabel(monthKey);
    const startDate = monthly.month_starting_date || `${monthKey}-01`;
    const daysTracked = Number(
      monthly.days_tracked_in_month ||
      rollups.days_tracked_in_month ||
      selection.weekend_summary_context?.days_tracked_in_month ||
      rawRows[0]?.days_tracked_in_month ||
      1
    );

    const normalizeMonthlyRow = (r) => {
      const entity = String(r.entity || r.state || r.jurisdiction || "Lagos").trim();
      const latestPrimary = firstFiniteNumber(
        [r.latest_primary, r[primaryKey], r[pLower], r.primary_score, r.score],
        0
      );
      const monthlyPrimaryCum = firstFiniteNumber(
        [
          r.monthly_primary_cumulative,
          r[`monthly_${pLower}_cumulative`],
          r.cumulative_primary,
          r.mtd_primary,
          latestPrimary * daysTracked
        ],
        latestPrimary * daysTracked
      );
      const monthlyPrimaryAvg = firstFiniteNumber(
        [
          r.monthly_primary_avg,
          r[`monthly_${pLower}_avg`],
          r.primary_avg,
          daysTracked > 0 ? monthlyPrimaryCum / daysTracked : latestPrimary
        ],
        latestPrimary
      );
      const monthlyPrimaryNetDelta = firstFiniteNumber(
        [
          r.monthly_primary_net_delta,
          r[`monthly_${pLower}_net_delta`],
          r.mtd_net_delta,
          r[`${primaryKey}_delta`],
          r[`${pLower}_delta`]
        ],
        0
      );
      const latestSecondary = firstFiniteNumber(
        [r.latest_secondary, r[secondaryKey], r[sLower], r.secondary_score],
        0
      );
      const monthlySecondaryCum = firstFiniteNumber(
        [
          r.monthly_secondary_cumulative,
          r[`monthly_${sLower}_cumulative`],
          r.cumulative_secondary,
          r.mtd_secondary,
          latestSecondary * daysTracked
        ],
        latestSecondary * daysTracked
      );
      const monthlySecondaryAvg = firstFiniteNumber(
        [
          r.monthly_secondary_avg,
          r[`monthly_${sLower}_avg`],
          r.secondary_avg,
          daysTracked > 0 ? monthlySecondaryCum / daysTracked : latestSecondary
        ],
        latestSecondary
      );
      const monthlySecondaryNetDelta = firstFiniteNumber(
        [
          r.monthly_secondary_net_delta,
          r[`monthly_${sLower}_net_delta`],
          r[`${secondaryKey}_delta`],
          r[`${sLower}_delta`]
        ],
        0
      );

      return {
        entity,
        zone: resolveZone(r),
        days_tracked_in_month: Number(r.days_tracked_in_month || daysTracked),
        monthly_primary_cumulative: monthlyPrimaryCum,
        monthly_primary_avg: monthlyPrimaryAvg,
        monthly_primary_net_delta: monthlyPrimaryNetDelta,
        latest_primary: latestPrimary,
        monthly_secondary_cumulative: monthlySecondaryCum,
        monthly_secondary_avg: monthlySecondaryAvg,
        monthly_secondary_net_delta: monthlySecondaryNetDelta,
        latest_secondary: latestSecondary
      };
    };

    const sourceList = rawRows.length > 0 ? rawRows : fallbackJurisdictions;
    const normalizedRows = sourceList.map(normalizeMonthlyRow);

    if (normalizedRows.length === 0) {
      normalizedRows.push(
        normalizeMonthlyRow({
          entity: metrics.top_primary_entity || "Lagos",
          [primaryKey]: metrics.top_primary_score ?? 8.5,
          [secondaryKey]: 2.2
        })
      );
    }

    const byCumulative = normalizedRows
      .slice()
      .sort((a, b) => Number(b.monthly_primary_cumulative ?? 0) - Number(a.monthly_primary_cumulative ?? 0));

    const byNetGain = byCumulative
      .slice()
      .sort((a, b) => Number(b.monthly_primary_net_delta ?? 0) - Number(a.monthly_primary_net_delta ?? 0));
    const bySecCumulative = byCumulative
      .slice()
      .sort((a, b) => Number(b.monthly_secondary_cumulative ?? 0) - Number(a.monthly_secondary_cumulative ?? 0));
    const byLowSecCumulative = byCumulative
      .slice()
      .sort((a, b) => Number(a.monthly_secondary_cumulative ?? 0) - Number(b.monthly_secondary_cumulative ?? 0));

    return {
      isWeekendSummary: true,
      summaryKind: "monthly",
      monthKey,
      monthLabel,
      startDate,
      endDate,
      daysTracked,
      rows: byCumulative,
      top3: byCumulative.slice(0, 3),
      trailing3: byCumulative.slice(-3).reverse(),
      topClimber: byNetGain[0] || byCumulative[0],
      secondClimber: byNetGain[1] || byCumulative[1] || byCumulative[0],
      topSecondary: bySecCumulative[0] || byCumulative[0],
      secondSecondary: bySecCumulative[1] || byCumulative[1] || byCumulative[0],
      lowestSecondary:
        byLowSecCumulative.find((r) => r.entity !== (bySecCumulative[0] && bySecCumulative[0].entity)) ||
        byLowSecCumulative[0] ||
        byCumulative[0]
    };
  }

  return { isWeekendSummary: false, summaryKind: "none" };
}

/* ===========================
   GOVERNANCE SUBDOMAIN 37-JURISDICTION EXECUTIVE LEDGER TABLE (DAILY / WEEKLY / MONTHLY)
   =========================== */
function buildGovernanceSubdomainTableHtml({ dateStr, jurisdictions, registry, rollup }) {
  if (rollup && rollup.isWeekendSummary && rollup.summaryKind === "weekly") {
    const rowsHtml = rollup.rows
      .map((r, idx) => {
        const entity = String(r.entity || "—").trim();
        const zone = resolveZone(r);
        const gov = lookupGovernor(registry, entity);
        const execLabel = gov
          ? `${gov.title === "Minister" ? "Min." : "Gov."} ${gov.executive}`
          : "State Executive";
        const avgPsi = formatNum(r.weekly_primary_avg ?? 0, 2);
        const netDelta = formatDelta(r.weekly_primary_net_delta ?? 0);
        const avgSis = formatNum(r.weekly_secondary_avg ?? 0, 2);
        const fridayPsi = formatNum(r.latest_primary ?? 0, 1);
        const deltaColor = Number(r.weekly_primary_net_delta ?? 0) >= 0 ? "#047857" : "#b45309";
        const bg = idx % 2 === 0 ? "#ffffff" : "#f8fafc";

        return `<tr style="background: ${bg}; border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 9px 11px; font-size: 12.5px; color: #64748b; font-weight: 700; white-space: nowrap;">#${idx + 1}</td>
          <td style="padding: 9px 11px; font-size: 13px; color: #0f172a; font-weight: 700; white-space: nowrap;">${escapeHtml(entity)}</td>
          <td style="padding: 9px 11px; font-size: 12px; color: #0369a1; font-weight: 700; white-space: nowrap;">${escapeHtml(zone)}</td>
          <td style="padding: 9px 11px; font-size: 12.5px; color: #334155; white-space: nowrap;">${escapeHtml(execLabel)}</td>
          <td style="padding: 9px 11px; font-size: 13px; color: #0f172a; font-weight: 700; white-space: nowrap;">${escapeHtml(avgPsi)} <span style="color: ${deltaColor}; font-size: 11.5px;">(${escapeHtml(netDelta)})</span></td>
          <td style="padding: 9px 11px; font-size: 13px; color: #334155; white-space: nowrap;">${escapeHtml(fridayPsi)} PSI | ${escapeHtml(avgSis)} avg SIS</td>
        </tr>`;
      })
      .join("\n");

    return `<div style="margin: 20px 0 24px; overflow-x: auto; -webkit-overflow-scrolling: touch; border: 1px solid #cbd5e1; border-radius: 8px; background: #ffffff;">
  <div style="padding: 12px 14px; background: #0f172a; color: #ffffff; font-size: 13px; font-weight: 700; letter-spacing: 0.4px;">
    WEEKLY GOVERNANCE CHART-TOPPERS LEDGER (${escapeHtml(rollup.isoWeek)} | ENDING ${escapeHtml(rollup.endDate)} UTC)
  </div>
  <table style="width: 100%; border-collapse: collapse; text-align: left; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
    <thead>
      <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1; color: #1e293b; font-size: 11.5px; text-transform: uppercase;">
        <th style="padding: 10px 11px; white-space: nowrap;">Rank</th>
        <th style="padding: 10px 11px; white-space: nowrap;">Jurisdiction</th>
        <th style="padding: 10px 11px; white-space: nowrap;">Zone</th>
        <th style="padding: 10px 11px; white-space: nowrap;">Governor / Minister</th>
        <th style="padding: 10px 11px; white-space: nowrap;">Weekly Avg PSI (Net)</th>
        <th style="padding: 10px 11px; white-space: nowrap;">Fri Close & Weekly SIS</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
  <div style="padding: 10px 14px; background: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 12px; color: #475569;">
    Weekly chart-toppers ranked by ${escapeHtml(String(rollup.daysTracked))}-day Policy Signal Index average on <a href="${GOVERNANCE_POLICY_TRACKER_URL}" style="color: #0284c7; font-weight: 600;">Daily Policy Tracker</a> & <a href="${GOVERNANCE_MACRO_TERMINAL_URL}" style="color: #0284c7; font-weight: 600;">Daily Macro Intelligence Terminal</a>.
  </div>
</div>`;
  }

  if (rollup && rollup.isWeekendSummary && rollup.summaryKind === "monthly") {
    const rowsHtml = rollup.rows
      .map((r, idx) => {
        const entity = String(r.entity || "—").trim();
        const zone = resolveZone(r);
        const gov = lookupGovernor(registry, entity);
        const execLabel = gov
          ? `${gov.title === "Minister" ? "Min." : "Gov."} ${gov.executive}`
          : "State Executive";
        const cumPsi = formatNum(r.monthly_primary_cumulative ?? 0, 1);
        const avgPsi = formatNum(r.monthly_primary_avg ?? 0, 2);
        const netDelta = formatDelta(r.monthly_primary_net_delta ?? 0);
        const cumSis = formatNum(r.monthly_secondary_cumulative ?? 0, 1);
        const deltaColor = Number(r.monthly_primary_net_delta ?? 0) >= 0 ? "#047857" : "#b45309";
        const bg = idx % 2 === 0 ? "#ffffff" : "#f8fafc";

        return `<tr style="background: ${bg}; border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 9px 11px; font-size: 12.5px; color: #64748b; font-weight: 700; white-space: nowrap;">#${idx + 1}</td>
          <td style="padding: 9px 11px; font-size: 13px; color: #0f172a; font-weight: 700; white-space: nowrap;">${escapeHtml(entity)}</td>
          <td style="padding: 9px 11px; font-size: 12px; color: #0369a1; font-weight: 700; white-space: nowrap;">${escapeHtml(zone)}</td>
          <td style="padding: 9px 11px; font-size: 12.5px; color: #334155; white-space: nowrap;">${escapeHtml(execLabel)}</td>
          <td style="padding: 9px 11px; font-size: 13px; color: #0f172a; font-weight: 700; white-space: nowrap;">${escapeHtml(cumPsi)} pts <span style="color: ${deltaColor}; font-size: 11.5px;">(${escapeHtml(netDelta)})</span></td>
          <td style="padding: 9px 11px; font-size: 13px; color: #334155; white-space: nowrap;">${escapeHtml(avgPsi)} avg | ${escapeHtml(cumSis)} SIS pts</td>
        </tr>`;
      })
      .join("\n");

    return `<div style="margin: 20px 0 24px; overflow-x: auto; -webkit-overflow-scrolling: touch; border: 1px solid #cbd5e1; border-radius: 8px; background: #ffffff;">
  <div style="padding: 12px 14px; background: #0f172a; color: #ffffff; font-size: 13px; font-weight: 700; letter-spacing: 0.4px;">
    ${escapeHtml(rollup.monthLabel.toUpperCase())} CUMULATIVE CHART-TOPPERS LEDGER (${escapeHtml(String(rollup.daysTracked))} TRACKED DAYS THROUGH ${escapeHtml(rollup.endDate)} UTC)
  </div>
  <table style="width: 100%; border-collapse: collapse; text-align: left; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
    <thead>
      <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1; color: #1e293b; font-size: 11.5px; text-transform: uppercase;">
        <th style="padding: 10px 11px; white-space: nowrap;">Rank</th>
        <th style="padding: 10px 11px; white-space: nowrap;">Jurisdiction</th>
        <th style="padding: 10px 11px; white-space: nowrap;">Zone</th>
        <th style="padding: 10px 11px; white-space: nowrap;">Governor / Minister</th>
        <th style="padding: 10px 11px; white-space: nowrap;">MTD Cumulative PSI (Net)</th>
        <th style="padding: 10px 11px; white-space: nowrap;">Daily Avg & MTD SIS</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
  <div style="padding: 10px 14px; background: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 12px; color: #475569;">
    Month-to-date cumulative leaderboard across ${escapeHtml(String(rollup.daysTracked))} active sessions on <a href="${GOVERNANCE_POLICY_TRACKER_URL}" style="color: #0284c7; font-weight: 600;">Daily Policy Tracker</a> & <a href="${GOVERNANCE_MACRO_TERMINAL_URL}" style="color: #0284c7; font-weight: 600;">Daily Macro Intelligence Terminal</a>.
  </div>
</div>`;
  }

  const sorted = (Array.isArray(jurisdictions) ? jurisdictions : [])
    .slice()
    .sort((a, b) => Number(b.PSI ?? b.psi ?? 0) - Number(a.PSI ?? a.psi ?? 0));

  if (!sorted.length) return "";

  const rowsHtml = sorted
    .map((r, idx) => {
      const entity = String(r.entity || r.state || "—").trim();
      const zone = resolveZone(r);
      const gov = lookupGovernor(registry, entity);
      const execLabel = gov
        ? `${gov.title === "Minister" ? "Min." : "Gov."} ${gov.executive}`
        : "State Executive";
      const psiVal = formatNum(r.PSI ?? r.psi ?? 0, 1);
      const psiDelta = formatDelta(r.PSI_delta ?? r.psi_delta ?? 0);
      const sisVal = formatNum(r.SIS ?? r.sis ?? 0, 1);
      const sisDelta = formatDelta(r.SIS_delta ?? r.sis_delta ?? 0);
      const deltaColor = Number(r.PSI_delta ?? r.psi_delta ?? 0) >= 0 ? "#047857" : "#b45309";
      const bg = idx % 2 === 0 ? "#ffffff" : "#f8fafc";

      return `<tr style="background: ${bg}; border-bottom: 1px solid #e2e8f0;">
        <td style="padding: 9px 11px; font-size: 12.5px; color: #64748b; font-weight: 700; white-space: nowrap;">#${idx + 1}</td>
        <td style="padding: 9px 11px; font-size: 13px; color: #0f172a; font-weight: 700; white-space: nowrap;">${escapeHtml(entity)}</td>
        <td style="padding: 9px 11px; font-size: 12px; color: #0369a1; font-weight: 700; white-space: nowrap;">${escapeHtml(zone)}</td>
        <td style="padding: 9px 11px; font-size: 12.5px; color: #334155; white-space: nowrap;">${escapeHtml(execLabel)}</td>
        <td style="padding: 9px 11px; font-size: 13px; color: #0f172a; font-weight: 700; white-space: nowrap;">${escapeHtml(psiVal)} <span style="color: ${deltaColor}; font-size: 11.5px;">(${escapeHtml(psiDelta)})</span></td>
        <td style="padding: 9px 11px; font-size: 13px; color: #334155; white-space: nowrap;">${escapeHtml(sisVal)} <span style="color: #64748b; font-size: 11.5px;">(${escapeHtml(sisDelta)})</span></td>
      </tr>`;
    })
    .join("\n");

  return `<div style="margin: 20px 0 24px; overflow-x: auto; -webkit-overflow-scrolling: touch; border: 1px solid #cbd5e1; border-radius: 8px; background: #ffffff;">
  <div style="padding: 12px 14px; background: #0f172a; color: #ffffff; font-size: 13px; font-weight: 700; letter-spacing: 0.4px;">
    DIPLOMAN GOVERNANCE SCORE: 37-JURISDICTION EXECUTIVE & POLICY LEDGER (${escapeHtml(dateStr)} UTC)
  </div>
  <table style="width: 100%; border-collapse: collapse; text-align: left; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
    <thead>
      <tr style="background: #f1f5f9; border-bottom: 2px solid #cbd5e1; color: #1e293b; font-size: 11.5px; text-transform: uppercase;">
        <th style="padding: 10px 11px; white-space: nowrap;">Rank</th>
        <th style="padding: 10px 11px; white-space: nowrap;">Jurisdiction</th>
        <th style="padding: 10px 11px; white-space: nowrap;">Zone</th>
        <th style="padding: 10px 11px; white-space: nowrap;">Governor / Minister</th>
        <th style="padding: 10px 11px; white-space: nowrap;">PSI (Delta)</th>
        <th style="padding: 10px 11px; white-space: nowrap;">SIS (Delta)</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>
  <div style="padding: 10px 14px; background: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 12px; color: #475569;">
    Track live executive policy telemetry on the <a href="${GOVERNANCE_POLICY_TRACKER_URL}" style="color: #0284c7; font-weight: 600;">Daily Policy Tracker</a> or inspect regional macro spreads on the <a href="${GOVERNANCE_MACRO_TERMINAL_URL}" style="color: #0284c7; font-weight: 600;">Daily Macro Intelligence Terminal</a>.
  </div>
</div>`;
}

/* ===========================
   GOVERNANCE SUBDOMAIN EXCLUSIVE DISPATCH (DAILY + SATURDAY WEEKLY + SUNDAY MONTHLY)
   =========================== */
function buildGovernanceSubdomainDispatch(selection, metrics, runDateStr, registry) {
  const angleId = String(selection.selected_angle_id || "01").padStart(2, "0");
  const normalizedRunDate = normalizeUtcDate(runDateStr, new Date().toISOString().slice(0, 10));
  const effectiveDataDate = normalizeUtcDate(
    selection.effective_data_date || metrics.effective_data_date || normalizedRunDate,
    normalizedRunDate
  );
  const rollup = getWeekendRollupBlock(selection, metrics, "PSI", "SIS", normalizedRunDate);
  const jurisdictions = Array.isArray(metrics.jurisdictions) ? metrics.jurisdictions : [];

  const formatExecTitle = (stateName) => {
    const gov = lookupGovernor(registry, stateName);
    if (!gov) return `${stateName} Administration`;
    return `${gov.title === "Minister" ? "Minister" : "Governor"} ${gov.executive}`;
  };

  const formatExecShort = (stateName) => {
    const gov = lookupGovernor(registry, stateName);
    if (!gov) return `${stateName} Executive`;
    return `${gov.title === "Minister" ? "Min." : "Gov."} ${gov.executive}`;
  };

  // SATURDAY: WEEKLY CHART-TOPPERS SUBDOMAIN DISPATCH
  if (rollup.isWeekendSummary && rollup.summaryKind === "weekly") {
    const w1 = rollup.top3[0] || rollup.rows[0] || { entity: "Lagos", weekly_primary_avg: 0, latest_primary: 0, weekly_primary_net_delta: 0 };
    const w2 = rollup.top3[1] || rollup.rows[1] || w1;
    const w3 = rollup.top3[2] || rollup.rows[2] || w2;

    const featuredStateName =
      angleId === "27"
        ? (rollup.topSecondary && rollup.topSecondary.entity) || w1.entity
        : angleId === "28"
          ? (rollup.topClimber && rollup.topClimber.entity) || w1.entity
          : w1.entity;

    const featuredGovEntry = lookupGovernor(registry, featuredStateName) || lookupGovernor(registry, "Lagos");
    const w1Avg = formatNum(w1.weekly_primary_avg ?? 0, 2);
    const w2Avg = formatNum(w2.weekly_primary_avg ?? 0, 2);
    const w3Avg = formatNum(w3.weekly_primary_avg ?? 0, 2);
    const climber = rollup.topClimber || w1;
    const climberDelta = formatDelta(climber.weekly_primary_net_delta ?? 0);

    const title = `Weekly Governance Chart-Toppers (${rollup.isoWeek}): ${w1.entity} (${w1Avg} Avg PSI) & 37-Jurisdiction Ledger`;
    const summary = `Weekly chart-toppers for ${rollup.isoWeek} (ending ${rollup.endDate}) rank ${w1.entity} (${w1Avg} avg PSI), ${w2.entity} (${w2Avg}), and ${w3.entity} (${w3Avg}) across 37 jurisdictions.`;
    const leadNarrative = `Closing the ${rollup.daysTracked}-session trading week (${rollup.startDate} to ${rollup.endDate}, ${rollup.isoWeek}), the <a href="${GOVERNANCE_SUBDOMAIN_URL}/">Diploman Governance Score</a> weekly chart-toppers ledger crowns ${w1.entity} (${formatExecTitle(w1.entity)}) at a ${w1Avg} PSI weekly average, ahead of ${w2.entity} (${w2Avg} PSI) and ${w3.entity} (${w3Avg} PSI).`;

    const subP1 =
      `Across the full ${rollup.isoWeek} cycle on the <a href="${GOVERNANCE_MACRO_TERMINAL_URL}">Daily Macro Intelligence Terminal</a>, ` +
      `${climber.entity} (${formatExecShort(climber.entity)}) recorded the strongest net weekly PSI movement at ${climberDelta}, while ${w1.entity} closed Friday at ${formatNum(w1.latest_primary ?? 0, 1)} PSI to secure the weekly chart-topper rank.`;

    const subP2 =
      `On the <a href="${GOVERNANCE_POLICY_TRACKER_URL}">Daily Policy Tracker</a>, weekly State Instability Score averages were led by ${rollup.topSecondary.entity} (${formatNum(rollup.topSecondary.weekly_secondary_avg ?? 0, 2)} avg SIS), contrasting with lowest weekly instability pressure in ${rollup.lowestSecondary.entity} (${formatNum(rollup.lowestSecondary.weekly_secondary_avg ?? 0, 2)} avg SIS). Inspect the complete 37-jurisdiction weekly chart-toppers table below.`;

    const tableHtml = buildGovernanceSubdomainTableHtml({
      dateStr: effectiveDataDate,
      jurisdictions,
      registry,
      rollup
    });

    return {
      state: featuredStateName,
      executive: formatExecTitle(featuredStateName),
      effectiveDataDate,
      title,
      summary,
      leadNarrative,
      storyBody: [subP1, subP2],
      tableHtml,
      labels: [...new Set([
        "Governance Score",
        "Diploman Governance Score",
        "Weekly Chart Toppers",
        rollup.isoWeek,
        featuredStateName
      ])],
      featuredImage: {
        src: (featuredGovEntry && featuredGovEntry.src) || GOVERNANCE_FALLBACK_BANNER,
        alt: (featuredGovEntry && featuredGovEntry.alt) || `${featuredStateName} Weekly Governance Chart Topper`,
        aria_label: (featuredGovEntry && featuredGovEntry.aria_label) || `${featuredStateName} Weekly Governance Telemetry`,
        target_url: GOVERNANCE_SUBDOMAIN_URL
      }
    };
  }

  // SUNDAY: MONTHLY CUMULATIVE CHART-TOPPERS SUBDOMAIN DISPATCH
  if (rollup.isWeekendSummary && rollup.summaryKind === "monthly") {
    const m1 = rollup.top3[0] || rollup.rows[0] || { entity: "Lagos", monthly_primary_cumulative: 0, monthly_primary_avg: 0, monthly_primary_net_delta: 0 };
    const m2 = rollup.top3[1] || rollup.rows[1] || m1;
    const m3 = rollup.top3[2] || rollup.rows[2] || m2;

    const featuredStateName =
      angleId === "30"
        ? (rollup.topSecondary && rollup.topSecondary.entity) || m1.entity
        : m1.entity;

    const featuredGovEntry = lookupGovernor(registry, featuredStateName) || lookupGovernor(registry, "Lagos");
    const m1Cum = formatNum(m1.monthly_primary_cumulative ?? 0, 1);
    const m1Avg = formatNum(m1.monthly_primary_avg ?? 0, 2);
    const m2Cum = formatNum(m2.monthly_primary_cumulative ?? 0, 1);
    const m3Cum = formatNum(m3.monthly_primary_cumulative ?? 0, 1);
    const climber = rollup.topClimber || m1;
    const climberDelta = formatDelta(climber.monthly_primary_net_delta ?? 0);

    const title = `${rollup.monthLabel} Cumulative Chart-Toppers: ${m1.entity} (${m1Cum} PSI Pts) Leads 37-Jurisdiction MTD Board`;
    const summary = `Month-to-date cumulative Governance Score standings through ${rollup.endDate} (${rollup.daysTracked} days) place ${m1.entity} (${m1Cum} pts) ahead of ${m2.entity} (${m2Cum} pts) and ${m3.entity} (${m3Cum} pts).`;
    const leadNarrative = `Aggregating ${rollup.daysTracked} active sessions across ${rollup.monthLabel} (${rollup.startDate} through ${rollup.endDate}), the <a href="${GOVERNANCE_SUBDOMAIN_URL}/">Diploman Governance Score</a> cumulative chart-toppers board ranks ${m1.entity} (${formatExecTitle(m1.entity)}) first with ${m1Cum} cumulative PSI points (${m1Avg} daily avg), outpacing ${m2.entity} (${m2Cum} pts) and ${m3.entity} (${m3Cum} pts).`;

    const subP1 =
      `Within the ${rollup.monthLabel} cumulative matrix on the <a href="${GOVERNANCE_MACRO_TERMINAL_URL}">Daily Macro Intelligence Terminal</a>, ` +
      `${climber.entity} (${formatExecShort(climber.entity)}) holds the sharpest net month-to-date PSI gain at ${climberDelta}, reinforcing upper-tier separation ahead of Monday's fresh weekday session.`;

    const subP2 =
      `Cumulative State Instability Score totals on the <a href="${GOVERNANCE_POLICY_TRACKER_URL}">Daily Policy Tracker</a> are paced by ${rollup.topSecondary.entity} (${formatNum(rollup.topSecondary.monthly_secondary_cumulative ?? 0, 1)} cumulative SIS pts), while ${rollup.lowestSecondary.entity} maintains the lowest cumulative instability footprint (${formatNum(rollup.lowestSecondary.monthly_secondary_cumulative ?? 0, 1)} pts). Review the full 37-jurisdiction monthly cumulative ledger below.`;

    const tableHtml = buildGovernanceSubdomainTableHtml({
      dateStr: effectiveDataDate,
      jurisdictions,
      registry,
      rollup
    });

    return {
      state: featuredStateName,
      executive: formatExecTitle(featuredStateName),
      effectiveDataDate,
      title,
      summary,
      leadNarrative,
      storyBody: [subP1, subP2],
      tableHtml,
      labels: [...new Set([
        "Governance Score",
        "Diploman Governance Score",
        "Monthly Cumulative Toppers",
        rollup.monthLabel,
        featuredStateName
      ])],
      featuredImage: {
        src: (featuredGovEntry && featuredGovEntry.src) || GOVERNANCE_FALLBACK_BANNER,
        alt: (featuredGovEntry && featuredGovEntry.alt) || `${featuredStateName} Monthly Cumulative Chart Topper`,
        aria_label: (featuredGovEntry && featuredGovEntry.aria_label) || `${featuredStateName} Monthly Cumulative Governance Telemetry`,
        target_url: GOVERNANCE_SUBDOMAIN_URL
      }
    };
  }

  // MONDAY-FRIDAY: DAILY 3-MODE TELEMETRY DISPATCH
  const dataRefPhrase = normalizedRunDate;
  const rankedPsi = jurisdictions
    .slice()
    .sort((a, b) => Number(b.PSI ?? b.psi ?? 0) - Number(a.PSI ?? a.psi ?? 0));
  const rankedSis = jurisdictions
    .slice()
    .sort((a, b) => Number(b.SIS ?? b.sis ?? 0) - Number(a.SIS ?? a.sis ?? 0));
  const lowestSis = jurisdictions
    .slice()
    .sort((a, b) => Number(a.SIS ?? a.sis ?? 0) - Number(b.SIS ?? b.sis ?? 0));

  const topState = rankedPsi[0] || {
    entity: metrics.top_primary_entity || "Lagos",
    PSI: metrics.top_primary_score ?? 8.5,
    PSI_delta: 0,
    SIS: 2.2,
    SIS_delta: 0
  };
  const secondState = rankedPsi[1] || topState;
  const topInstabilityState = rankedSis[0] || topState;
  const lowestInstabilityState =
    lowestSis.find((r) => r && r.entity && r.entity !== topInstabilityState.entity) ||
    lowestSis[0] ||
    topState;

  const zoneStats = computeZoneStats(jurisdictions, {
    primaryKeys: ["PSI", "psi", "psi_score", "score", "primary_score"],
    secondaryKeys: ["SIS", "sis", "sis_score", "secondary_score"]
  });
  const zonesByPsi = [...zoneStats].sort((a, b) => b.pMean - a.pMean);
  const leadZone = zonesByPsi[0] || {
    zone: "SW",
    zoneLabel: "South-West",
    pMean: Number(topState.PSI ?? 8.0),
    sMean: Number(topState.SIS ?? 2.2),
    leader: topState,
    leaderScore: Number(topState.PSI ?? 8.0)
  };
  const secondZone = zonesByPsi[1] || leadZone;

  const daySeed = String(normalizedRunDate || "")
    .split("")
    .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, Number(angleId) || 17);

  const modeSelector = daySeed % 3;
  const topStateName = topState.entity || "Lagos";
  const topStateExec = formatExecTitle(topStateName);
  const topPsiFmt = formatNum(topState.PSI ?? topState.psi ?? 0, 1);
  const topSisFmt = formatNum(topState.SIS ?? topState.sis ?? 0, 1);

  const riskStateName = topInstabilityState.entity || "Borno";
  const riskStateExec = formatExecShort(riskStateName);
  const riskSisFmt = formatNum(topInstabilityState.SIS ?? topInstabilityState.sis ?? 0, 1);

  const stableStateName = lowestInstabilityState.entity || "Osun";
  const stableSisFmt = formatNum(lowestInstabilityState.SIS ?? lowestInstabilityState.sis ?? 0, 1);

  let title;
  let summary;
  let leadNarrative;
  let featuredStateName;

  if (modeSelector === 0) {
    featuredStateName = topStateName;
    title = `Governance Score Ledger: ${topStateName} (${topPsiFmt} PSI) & 37-Jurisdiction Executive Telemetry`;
    summary = `Full 37-jurisdiction Governance Score ledger led by ${topStateName} under ${topStateExec} (${topPsiFmt} PSI) on ${dataRefPhrase}.`;
    leadNarrative = `Updated on ${dataRefPhrase}, the <a href="${GOVERNANCE_SUBDOMAIN_URL}/">Diploman Governance Score</a> 37-jurisdiction ledger places ${topStateName}—led by ${topStateExec}—at the top of the Policy Signal Index table with ${topPsiFmt} PSI (${formatDelta(topState.PSI_delta ?? 0)}) and ${topSisFmt} SIS, tracked live on the <a href="${GOVERNANCE_POLICY_TRACKER_URL}">Daily Policy Tracker</a>.`;
  } else if (modeSelector === 1) {
    featuredStateName = (leadZone.leader && leadZone.leader.entity) || topStateName;
    title = `Governance Macro Intel: ${leadZone.zoneLabel} (${leadZone.pMean.toFixed(2)} PSI) Leads 6-Zone Policy Telemetry`;
    summary = `Six-zone Governance Macro matrix ranks ${leadZone.zoneLabel} (${leadZone.pMean.toFixed(2)} PSI) ahead of ${secondZone.zoneLabel} (${secondZone.pMean.toFixed(2)} PSI) on ${dataRefPhrase}.`;
    leadNarrative = `Aggregating executive policy output and stability exposure across all six geopolitical zones on ${dataRefPhrase}, the <a href="${GOVERNANCE_MACRO_TERMINAL_URL}">Daily Macro Intelligence Terminal</a> ranks ${leadZone.zoneLabel} (${leadZone.zone}) first at a ${leadZone.pMean.toFixed(2)} PSI mean (anchored by ${featuredStateName} under ${formatExecShort(featuredStateName)} at ${formatNum(leadZone.leaderScore, 1)} PSI), ahead of ${secondZone.zoneLabel} (${secondZone.zone}) on ${secondZone.pMean.toFixed(2)} PSI.`;
  } else {
    featuredStateName = riskStateName;
    title = `Policy Tracker Watch: ${riskStateName} (${riskSisFmt} SIS) vs. ${stableStateName} (${stableSisFmt} SIS) Stability Spread`;
    summary = `Subnational stability watch tracks ${riskStateName} (${riskSisFmt} SIS) against benchmark ${stableStateName} (${stableSisFmt} SIS) on ${dataRefPhrase}.`;
    leadNarrative = `Auditing subnational stability pressure alongside executive delivery on ${dataRefPhrase}, the <a href="${GOVERNANCE_POLICY_TRACKER_URL}">Daily Policy Tracker</a> logs ${riskStateName} (${riskStateExec}) at ${riskSisFmt} on the State Instability Score, contrasting with federation-low instability pressure in ${stableStateName} (${stableSisFmt} SIS) while ${topStateName} leads policy execution at ${topPsiFmt} PSI.`;
  }

  const featuredGovEntry =
    lookupGovernor(registry, featuredStateName) || lookupGovernor(registry, topStateName);
  const featuredImgSrc = (featuredGovEntry && featuredGovEntry.src) || GOVERNANCE_FALLBACK_BANNER;
  const featuredImgAlt =
    (featuredGovEntry && featuredGovEntry.alt) || `${featuredStateName} Governance Score Telemetry`;
  const featuredImgAria =
    (featuredGovEntry && featuredGovEntry.aria_label) ||
    `${featuredStateName} Governance Policy Intelligence`;
  const featuredExecFull = formatExecTitle(featuredStateName);

  const regionalSentence = buildRegionalMeanSentence(jurisdictions, {
    primaryKeys: ["PSI", "psi", "psi_score", "score", "primary_score"],
    secondaryKeys: ["SIS", "sis", "sis_score", "secondary_score"],
    primaryUnit: "PSI",
    secondaryUnit: "SIS",
    entityLabel: "states and FCT"
  });

  const subP1 =
    `Across the <a href="${GOVERNANCE_MACRO_TERMINAL_URL}">Daily Macro Intelligence Terminal</a> grid on ${dataRefPhrase}, ` +
    `${regionalSentence} Second-placed ${secondState.entity} (${formatExecShort(secondState.entity)}) holds ${formatNum(secondState.PSI ?? secondState.psi ?? 0, 1)} PSI, keeping pace behind national frontrunner ${topStateName} (${topPsiFmt} PSI).`;

  const top3SisWatchText = rankedSis.slice(0, 3).length
    ? formatList(
        rankedSis.slice(0, 3),
        (r) => `${r.entity} (${formatExecShort(r.entity)}, ${formatNum(r.SIS ?? r.sis ?? 0, 1)} SIS)`
      )
    : `${riskStateName} (${riskSisFmt} SIS)`;

  const subP2 =
    `On the <a href="${GOVERNANCE_POLICY_TRACKER_URL}">Daily Policy Tracker</a>, upper State Instability Score readings are recorded in ${top3SisWatchText}. ` +
    `Every state and FCT administration is recalibrated daily against executive policy actions and institutional delivery telemetry before updating the 37-jurisdiction ledger below.`;

  const tableHtml = buildGovernanceSubdomainTableHtml({
    dateStr: effectiveDataDate,
    jurisdictions,
    registry,
    rollup: null
  });

  return {
    state: featuredStateName,
    executive: featuredExecFull,
    effectiveDataDate,
    title,
    summary,
    leadNarrative,
    storyBody: [subP1, subP2],
    tableHtml,
    labels: [...new Set([
      "Governance Score",
      "Diploman Governance Score",
      leadZone.zoneLabel,
      featuredStateName,
      "37-Jurisdiction Telemetry"
    ])],
    featuredImage: {
      src: featuredImgSrc,
      alt: featuredImgAlt,
      aria_label: featuredImgAria,
      target_url: GOVERNANCE_SUBDOMAIN_URL
    }
  };
}

/* ===========================
   PURE NODE.JS 1200x600 PNG RENDERER (FOOTBALL CARDS)
   =========================== */
const CRC_TABLE = (() => {
  const tbl = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    tbl[n] = c >>> 0;
  }
  return tbl;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(typeStr, dataBuf) {
  const typeBuf = Buffer.from(typeStr, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(dataBuf.length, 0);
  const crcInput = Buffer.concat([typeBuf, dataBuf]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, dataBuf, crcBuf]);
}

function parseHexRgba(hex, alpha = 255) {
  const clean = String(hex || "#0F172A").replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean[0] + clean[0] + clean[1] + clean[1] + clean[2] + clean[2]
      : clean.padEnd(6, "0").slice(0, 6);
  return [
    parseInt(full.slice(0, 2), 16) || 0,
    parseInt(full.slice(2, 4), 16) || 0,
    parseInt(full.slice(4, 6), 16) || 0,
    Math.max(0, Math.min(255, alpha))
  ];
}

const GLYPHS_5X7 = {
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "\"": ["01010", "01010", "01010", "00000", "00000", "00000", "00000"],
  "#": ["01010", "11111", "01010", "01010", "11111", "01010", "00000"],
  "$": ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "%": ["11001", "11010", "00100", "01000", "10110", "10011", "00000"],
  "&": ["01100", "10010", "01100", "10101", "10010", "01101", "00000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "*": ["00000", "10101", "01110", "11111", "01110", "10101", "00000"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  ",": ["00000", "00000", "00000", "00000", "00110", "00110", "01100"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "/": ["00001", "00010", "00100", "01000", "10000", "00000", "00000"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "01100", "01000"],
  "<": ["00010", "00100", "01000", "10000", "01000", "00100", "00010"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
  ">": ["01000", "00100", "00010", "00001", "00010", "00100", "01000"],
  "?": ["01110", "10001", "00010", "00100", "00100", "00000", "00100"],
  "@": ["01110", "10001", "10111", "10101", "10111", "10000", "01110"],
  "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  "D": ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
  "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  "J": ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  "Q": ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  "V": ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  "Z": ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "[": ["01110", "01000", "01000", "01000", "01000", "01000", "01110"],
  "\\": ["10000", "01000", "00100", "00010", "00001", "00000", "00000"],
  "]": ["01110", "00010", "00010", "00010", "00010", "00010", "01110"],
  "^": ["00100", "01010", "10001", "00000", "00000", "00000", "00000"],
  "_": ["00000", "00000", "00000", "00000", "00000", "00000", "11111"],
  "`": ["01000", "00100", "00010", "00000", "00000", "00000", "00000"],
  "a": ["00000", "00000", "01110", "00001", "01111", "10001", "01111"],
  "b": ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
  "c": ["00000", "00000", "01110", "10001", "10000", "10001", "01110"],
  "d": ["00001", "00001", "01111", "10001", "10001", "10001", "01111"],
  "e": ["00000", "00000", "01110", "10001", "11111", "10000", "01110"],
  "f": ["00110", "01001", "01000", "11100", "01000", "01000", "01000"],
  "g": ["00000", "00000", "01111", "10001", "10001", "01111", "00001"],
  "h": ["10000", "10000", "11110", "10001", "10001", "10001", "11110"],
  "i": ["00100", "00000", "01100", "00100", "00100", "00100", "01110"],
  "j": ["00010", "00000", "00110", "00010", "00010", "10010", "01100"],
  "k": ["10000", "10000", "10010", "10100", "11100", "10010", "10001"],
  "l": ["01100", "00100", "00100", "00100", "00100", "00100", "01110"],
  "m": ["00000", "00000", "11010", "10101", "10101", "10001", "10001"],
  "n": ["00000", "00000", "11110", "10001", "10001", "10001", "11110"],
  "o": ["00000", "00000", "01110", "10001", "10001", "10001", "01110"],
  "p": ["00000", "00000", "11110", "10001", "10001", "11110", "10000"],
  "q": ["00000", "00000", "01111", "10001", "10001", "01111", "00001"],
  "r": ["00000", "00000", "10110", "11001", "10000", "10000", "10000"],
  "s": ["00000", "00000", "01111", "10000", "01110", "00001", "11110"],
  "t": ["01000", "01000", "11110", "01000", "01000", "01001", "00110"],
  "u": ["00000", "00000", "10001", "10001", "10001", "10011", "01101"],
  "v": ["00000", "00000", "10001", "10001", "10001", "01010", "00100"],
  "w": ["00000", "00000", "10001", "10001", "10101", "10101", "01010"],
  "x": ["00000", "00000", "10001", "01010", "00100", "01010", "10001"],
  "y": ["00000", "00000", "10001", "10001", "01111", "00001", "01110"],
  "z": ["00000", "00000", "11111", "00010", "00100", "01000", "11111"],
  "|": ["00100", "00100", "00100", "00100", "00100", "00100", "00100"]
};

function sanitizeAsciiText(str) {
  return String(str ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[•·]/g, "|")
    .replace(/[—–]/g, "-")
    .replace(/[^\x20-\x7E]/g, " ");
}

function createPixelCanvas(width, height) {
  const buf = Buffer.alloc(width * height * 4, 0);

  function setPixel(x, y, rgba) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= width || iy >= height) return;
    const idx = (iy * width + ix) * 4;
    const [sr, sg, sb, sa] = rgba;
    if (sa >= 255) {
      buf[idx] = sr;
      buf[idx + 1] = sg;
      buf[idx + 2] = sb;
      buf[idx + 3] = 255;
      return;
    }
    const alpha = sa / 255;
    const inv = 1 - alpha;
    buf[idx] = Math.round(sr * alpha + buf[idx] * inv);
    buf[idx + 1] = Math.round(sg * alpha + buf[idx + 1] * inv);
    buf[idx + 2] = Math.round(sb * alpha + buf[idx + 2] * inv);
    buf[idx + 3] = Math.max(buf[idx + 3], Math.round(alpha * 255 + buf[idx + 3] * inv));
  }

  function fillGradientRect(x, y, w, h, topHex, bottomHex) {
    const c1 = parseHexRgba(topHex, 255);
    const c2 = parseHexRgba(bottomHex, 255);
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(width, Math.ceil(x + w));
    const y1 = Math.min(height, Math.ceil(y + h));
    for (let py = y0; py < y1; py++) {
      const t = h > 1 ? Math.max(0, Math.min(1, (py - y) / (h - 1))) : 0;
      const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
      const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
      const b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
      for (let px = x0; px < x1; px++) {
        const idx = (py * width + px) * 4;
        buf[idx] = r;
        buf[idx + 1] = g;
        buf[idx + 2] = b;
        buf[idx + 3] = 255;
      }
    }
  }

  function fillRect(x, y, w, h, hex, alpha = 255) {
    const rgba = parseHexRgba(hex, alpha);
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(width, Math.ceil(x + w));
    const y1 = Math.min(height, Math.ceil(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        setPixel(px, py, rgba);
      }
    }
  }

  function fillRoundRect(x, y, w, h, radius, hex, alpha = 255) {
    const r = Math.max(0, Math.min(radius, Math.floor(w / 2), Math.floor(h / 2)));
    if (r === 0) {
      fillRect(x, y, w, h, hex, alpha);
      return;
    }
    const rgba = parseHexRgba(hex, alpha);
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(width, Math.ceil(x + w));
    const y1 = Math.min(height, Math.ceil(y + h));
    const r2 = r * r;
    const leftEdge = x + r;
    const rightEdge = x + w - r;
    const topEdge = y + r;
    const bottomEdge = y + h - r;

    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        let dx = 0;
        let dy = 0;
        if (px < leftEdge) dx = leftEdge - px - 0.5;
        else if (px > rightEdge) dx = px - rightEdge - 0.5;
        if (py < topEdge) dy = topEdge - py - 0.5;
        else if (py > bottomEdge) dy = py - bottomEdge - 0.5;
        if (dx * dx + dy * dy <= r2) {
          setPixel(px, py, rgba);
        }
      }
    }
  }

  function strokeRoundRect(x, y, w, h, radius, strokeW, hex, alpha = 255) {
    const t = Math.max(1, strokeW);
    fillRoundRect(x, y, w, t, Math.min(radius, t), hex, alpha);
    fillRoundRect(x, y + h - t, w, t, Math.min(radius, t), hex, alpha);
    fillRoundRect(x, y, t, h, Math.min(radius, t), hex, alpha);
    fillRoundRect(x + w - t, y, t, h, Math.min(radius, t), hex, alpha);
  }

  function fillCircle(cx, cy, radius, hex, alpha = 255) {
    const rgba = parseHexRgba(hex, alpha);
    const x0 = Math.max(0, Math.floor(cx - radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const x1 = Math.min(width, Math.ceil(cx + radius));
    const y1 = Math.min(height, Math.ceil(cy + radius));
    const r2 = radius * radius;
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const dx = px - cx;
        const dy = py - cy;
        if (dx * dx + dy * dy <= r2) {
          setPixel(px, py, rgba);
        }
      }
    }
  }

  function measureText(text, scale = 2, letterSpacing = 1) {
    const clean = sanitizeAsciiText(text);
    if (!clean.length) return 0;
    const charStep = (5 + letterSpacing) * scale;
    return clean.length * charStep - letterSpacing * scale;
  }

  function drawText(text, x, y, options = {}) {
    const scale = Math.max(1, Math.round(options.scale || 2));
    const spacing = options.letterSpacing ?? 1;
    const hex = options.color || "#FFFFFF";
    const alpha = options.alpha ?? 255;
    const align = options.align || "left";
    const maxWidth = options.maxWidth || 0;
    const rgba = parseHexRgba(hex, alpha);

    let str = sanitizeAsciiText(text);
    if (maxWidth > 0 && measureText(str, scale, spacing) > maxWidth) {
      while (str.length > 1 && measureText(`${str}...`, scale, spacing) > maxWidth) {
        str = str.slice(0, -1).trimEnd();
      }
      str = `${str}...`;
    }

    const totalW = measureText(str, scale, spacing);
    let cursorX = x;
    if (align === "center") cursorX = x - totalW / 2;
    else if (align === "right") cursorX = x - totalW;

    const charStep = (5 + spacing) * scale;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      const glyph = GLYPHS_5X7[ch] || GLYPHS_5X7[ch.toUpperCase()] || GLYPHS_5X7[" "];
      const gx0 = cursorX + i * charStep;
      for (let row = 0; row < 7; row++) {
        const bits = glyph[row];
        for (let col = 0; col < 5; col++) {
          if (bits[col] === "1") {
            const px0 = gx0 + col * scale;
            const py0 = y + row * scale;
            for (let sy = 0; sy < scale; sy++) {
              for (let sx = 0; sx < scale; sx++) {
                setPixel(px0 + sx, py0 + sy, rgba);
              }
            }
          }
        }
      }
    }
  }

  function encodePngBuffer() {
    const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

    const stride = width * 4;
    const rawScanlines = Buffer.alloc((stride + 1) * height);
    for (let row = 0; row < height; row++) {
      const lineStart = row * (stride + 1);
      rawScanlines[lineStart] = 0;
      buf.copy(rawScanlines, lineStart + 1, row * stride, (row + 1) * stride);
    }

    const compressed = zlib.deflateSync(rawScanlines, { level: 6 });
    return Buffer.concat([
      signature,
      makePngChunk("IHDR", ihdr),
      makePngChunk("IDAT", compressed),
      makePngChunk("IEND", Buffer.alloc(0))
    ]);
  }

  return {
    fillGradientRect,
    fillRect,
    fillRoundRect,
    strokeRoundRect,
    fillCircle,
    measureText,
    drawText,
    encodePngBuffer
  };
}

function drawCardHeaderPng(c, { dateStr, leagueName, leagueCode, focusTag, headline, accentColor = "#2563EB" }) {
  c.fillGradientRect(0, 0, CARD_WIDTH, CARD_HEIGHT, "#0F172A", "#172554");
  c.fillRect(0, 0, CARD_WIDTH, 7, accentColor);

  c.fillRoundRect(56, 26, 268, 28, 4, accentColor);
  c.drawText("DIPLOMAN FOOTBALL STATS", 190, 36, {
    color: "#FFFFFF",
    scale: 2,
    align: "center"
  });

  c.fillRoundRect(338, 26, 270, 28, 4, "#1E293B");
  c.strokeRoundRect(338, 26, 270, 28, 4, 1, "#3B82F6");
  c.drawText(`${leagueName.toUpperCase()} (${leagueCode})`, 473, 36, {
    color: "#93C5FD",
    scale: 2,
    maxWidth: 254,
    align: "center"
  });

  c.drawText(`${dateStr} UTC`, 1144, 36, {
    color: "#94A3B8",
    scale: 2,
    align: "right"
  });

  c.drawText(focusTag.toUpperCase(), 56, 72, {
    color: "#60A5FA",
    scale: 2,
    maxWidth: 1088
  });

  c.drawText(headline, 56, 98, {
    color: "#FFFFFF",
    scale: 3,
    maxWidth: 1088
  });
}

function drawCardFooterPng(c) {
  c.fillRect(56, 548, 1088, 2, "#1E293B");
  c.drawText("PROPRIETARY TWO-HALF TELEMETRY  |  WWW.DIPLOMANTIMES.COM", 56, 566, {
    color: "#64748B",
    scale: 2,
    maxWidth: 1088
  });
}

function generateFootballTelemetryCardPng({
  dateStr,
  angleId,
  leagueName,
  leagueCode,
  focusTag,
  headline,
  rows,
  otherLeagues = []
}) {
  const c = createPixelCanvas(CARD_WIDTH, CARD_HEIGHT);
  const safeRows = (Array.isArray(rows) ? rows : []).slice(0, 5);
  const variant = pickCardVariantIndex(dateStr, angleId);

  if (variant === 0) {
    drawCardHeaderPng(c, { dateStr, leagueName, leagueCode, focusTag, headline, accentColor: "#2563EB" });

    c.fillRect(56, 144, 14, 14, "#2563EB");
    c.drawText("DFT (Two-Half Pts)", 78, 146, { color: "#CBD5E1", scale: 2 });

    c.fillRect(285, 144, 14, 14, "#10B981");
    c.drawText("STD (Full-Time Pts)", 307, 146, { color: "#CBD5E1", scale: 2 });

    c.drawText("WP = STD MINUS DFT", 1144, 146, { color: "#94A3B8", scale: 2, align: "right" });

    const maxPts = Math.max(
      20,
      ...safeRows.map((r) => Math.max(Number(r.dft_pts || 0), Number(r.std_pts || 0)))
    );
    const barMaxWidth = 490;

    safeRows.forEach((r, i) => {
      const y = 172 + i * 72;
      const dft = Number(r.dft_pts || 0);
      const std = Number(r.std_pts || 0);
      const wp = formatIntDelta(r.weak_points ?? std - dft);
      const dftW = Math.max(12, Math.round((dft / maxPts) * barMaxWidth));
      const stdW = Math.max(12, Math.round((std / maxPts) * barMaxWidth));
      const rank = String(i + 1).padStart(2, "0");

      c.fillRoundRect(56, y, 1088, 60, 6, "#1E293B");
      c.strokeRoundRect(56, y, 1088, 60, 6, 1, "#334155");
      c.drawText(rank, 76, y + 22, { color: "#60A5FA", scale: 2 });
      c.drawText(r.club, 114, y + 20, { color: "#F8FAFC", scale: 3, maxWidth: 215 });

      c.fillRoundRect(342, y + 10, dftW, 15, 3, "#2563EB");
      c.drawText(`${dft} DFT`, 352 + dftW, y + 12, { color: "#93C5FD", scale: 2 });

      c.fillRoundRect(342, y + 34, stdW, 15, 3, "#10B981");
      c.drawText(`${std} STD`, 352 + stdW, y + 36, { color: "#6EE7B7", scale: 2 });

      c.fillRoundRect(1022, y + 13, 106, 34, 5, "#0F172A");
      c.strokeRoundRect(1022, y + 13, 106, 34, 5, 1, "#3B82F6");
      c.drawText(`${wp} WP`, 1075, y + 24, { color: "#F8FAFC", scale: 2, align: "center" });
    });

    drawCardFooterPng(c);
  } else if (variant === 1) {
    drawCardHeaderPng(c, { dateStr, leagueName, leagueCode, focusTag, headline, accentColor: "#0EA5E9" });

    safeRows.slice(0, 4).forEach((r, i) => {
      const y = 148 + i * 96;
      const dft = Number(r.dft_pts || 0);
      const std = Number(r.std_pts || 0);
      const wp = formatIntDelta(r.weak_points ?? std - dft);

      c.fillRoundRect(56, y, 650, 84, 8, "#1E293B");
      c.strokeRoundRect(56, y, 650, 84, 8, 1, "#334155");
      c.fillCircle(94, y + 42, 18, "#2563EB");
      c.drawText(String(i + 1), 94, y + 36, { color: "#FFFFFF", scale: 2, align: "center" });
      c.drawText(r.club, 128, y + 18, { color: "#F8FAFC", scale: 3, maxWidth: 440 });
      c.drawText(`Two-Half: ${dft} pts | Full-Time: ${std} pts`, 128, y + 52, {
        color: "#94A3B8",
        scale: 2,
        maxWidth: 440
      });

      c.fillRoundRect(584, y + 24, 106, 36, 5, "#0F172A");
      c.strokeRoundRect(584, y + 24, 106, 36, 5, 1, "#60A5FA");
      c.drawText(`${wp} WP`, 637, y + 36, { color: "#93C5FD", scale: 2, align: "center" });
    });

    const topClub = safeRows[0] || { club: leagueName, dft_pts: 0, std_pts: 0, weak_points: 0 };
    c.fillRoundRect(726, 148, 418, 372, 8, "#1E293B");
    c.strokeRoundRect(726, 148, 418, 372, 8, 1, "#334155");
    c.drawText("BENCHMARK SNAPSHOT", 746, 170, { color: "#60A5FA", scale: 2 });
    c.drawText(`${topClub.club} (${Number(topClub.dft_pts || 0)} DFT)`, 746, 198, {
      color: "#FFFFFF",
      scale: 2,
      maxWidth: 380
    });

    safeRows.slice(0, 3).forEach((r, idx) => {
      const ny = 242 + idx * 84;
      const wp = formatIntDelta(r.weak_points ?? Number(r.std_pts || 0) - Number(r.dft_pts || 0));
      c.fillRoundRect(746, ny, 378, 70, 6, "#0F172A");
      c.strokeRoundRect(746, ny, 378, 70, 6, 1, "#1E293B");
      c.drawText(r.club, 762, ny + 14, { color: "#F8FAFC", scale: 2, maxWidth: 346 });
      c.drawText(`DFT ${Number(r.dft_pts || 0)} | STD ${Number(r.std_pts || 0)} | WP ${wp}`, 762, ny + 40, {
        color: "#6EE7B7",
        scale: 2,
        maxWidth: 346
      });
    });

    drawCardFooterPng(c);
  } else if (variant === 2) {
    drawCardHeaderPng(c, { dateStr, leagueName, leagueCode, focusTag, headline, accentColor: "#10B981" });

    safeRows.forEach((r, i) => {
      const y = 148 + i * 76;
      const dft = Number(r.dft_pts || 0);
      const std = Number(r.std_pts || 0);
      const wpNum = Number(r.weak_points ?? std - dft);
      const wpText = formatIntDelta(wpNum);
      const badgeColor = wpNum > 0 ? "#10B981" : wpNum < 0 ? "#F59E0B" : "#60A5FA";

      c.fillRoundRect(56, y, 1088, 64, 6, "#1E293B");
      c.strokeRoundRect(56, y, 1088, 64, 6, 1, "#334155");
      c.fillRoundRect(72, y + 14, 42, 36, 4, "#0F172A");
      c.drawText(`#${i + 1}`, 93, y + 26, { color: "#93C5FD", scale: 2, align: "center" });
      c.drawText(r.club, 128, y + 20, { color: "#F8FAFC", scale: 3, maxWidth: 420 });
      c.drawText(`DFT: ${dft} pts`, 565, y + 26, { color: "#93C5FD", scale: 2 });
      c.drawText(`STD: ${std} pts`, 740, y + 26, { color: "#6EE7B7", scale: 2 });

      c.fillRoundRect(974, y + 13, 154, 38, 5, "#0F172A");
      c.strokeRoundRect(974, y + 13, 154, 38, 5, 2, badgeColor);
      c.drawText(`WP ${wpText}`, 1051, y + 26, { color: badgeColor, scale: 2, align: "center" });
    });

    drawCardFooterPng(c);
  } else if (variant === 3) {
    drawCardHeaderPng(c, { dateStr, leagueName, leagueCode, focusTag, headline, accentColor: "#3B82F6" });

    safeRows.slice(0, 4).forEach((r, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 56 + col * 556;
      const y = 148 + row * 110;
      const dft = Number(r.dft_pts || 0);
      const std = Number(r.std_pts || 0);
      const wp = formatIntDelta(r.weak_points ?? std - dft);

      c.fillRoundRect(x, y, 532, 98, 8, "#1E293B");
      c.strokeRoundRect(x, y, 532, 98, 8, 1, "#334155");
      c.drawText(`RANK 0${i + 1}`, x + 18, y + 14, { color: "#60A5FA", scale: 2 });
      c.drawText(r.club, x + 18, y + 36, { color: "#F8FAFC", scale: 3, maxWidth: 380 });
      c.drawText(`Two-Half: ${dft} | Standard: ${std}`, x + 18, y + 70, {
        color: "#CBD5E1",
        scale: 2,
        maxWidth: 380
      });

      c.fillRoundRect(x + 412, y + 30, 102, 38, 5, "#0F172A");
      c.strokeRoundRect(x + 412, y + 30, 102, 38, 5, 1, "#3B82F6");
      c.drawText(`${wp} WP`, x + 463, y + 43, { color: "#FFFFFF", scale: 2, align: "center" });
    });

    const leagueStripText = (Array.isArray(otherLeagues) ? otherLeagues : [])
      .slice(0, 4)
      .map((l) => `${l.code || l.name}: ${l.dft_leader} (${l.dft_leader_pts} DFT)`)
      .join(" | ");

    c.fillRoundRect(56, 382, 1088, 146, 8, "#1E293B");
    c.strokeRoundRect(56, 382, 1088, 146, 8, 1, "#334155");
    c.drawText("MULTI-LEAGUE DFT LEADERS", 78, 404, { color: "#60A5FA", scale: 2 });
    c.drawText(leagueStripText || `${leagueName} (${leagueCode}) Two-Half Telemetry Active`, 78, 440, {
      color: "#F8FAFC",
      scale: 2,
      maxWidth: 1044
    });
    c.drawText("Tracked across two-half points (DFT), full-time points (STD), and Weak Points (WP).", 78, 480, {
      color: "#94A3B8",
      scale: 2,
      maxWidth: 1044
    });

    drawCardFooterPng(c);
  } else {
    drawCardHeaderPng(c, { dateStr, leagueName, leagueCode, focusTag, headline, accentColor: "#2563EB" });

    safeRows.slice(0, 3).forEach((r, i) => {
      const bx = 56 + i * 372;
      const dft = Number(r.dft_pts || 0);
      const std = Number(r.std_pts || 0);
      const wp = formatIntDelta(r.weak_points ?? std - dft);

      c.fillRoundRect(bx, 148, 344, 178, 8, "#1E293B");
      c.strokeRoundRect(bx, 148, 344, 178, 8, i === 0 ? 2 : 1, i === 0 ? "#60A5FA" : "#334155");
      c.drawText(`NO. 0${i + 1} IN ${leagueCode}`, bx + 18, 168, { color: "#93C5FD", scale: 2 });
      c.drawText(r.club, bx + 18, 194, { color: "#FFFFFF", scale: 3, maxWidth: 308 });
      c.drawText(`${dft} DFT`, bx + 18, 236, { color: "#60A5FA", scale: 3 });
      c.drawText(`${std} STD`, bx + 180, 240, { color: "#6EE7B7", scale: 2 });
      c.drawText(`WP Differential: ${wp}`, bx + 18, 286, { color: "#94A3B8", scale: 2, maxWidth: 308 });
    });

    safeRows.slice(3, 5).forEach((r, idx) => {
      const ly = 348 + idx * 86;
      const dft = Number(r.dft_pts || 0);
      const std = Number(r.std_pts || 0);
      const wp = formatIntDelta(r.weak_points ?? std - dft);

      c.fillRoundRect(56, ly, 1088, 72, 6, "#1E293B");
      c.strokeRoundRect(56, ly, 1088, 72, 6, 1, "#334155");
      c.drawText(`0${idx + 4}  ${r.club}`, 76, ly + 24, { color: "#F8FAFC", scale: 3, maxWidth: 460 });
      c.drawText(`${dft} DFT  /  ${std} STD`, 560, ly + 29, { color: "#93C5FD", scale: 2 });
      c.drawText(`${wp} WP`, 1124, ly + 29, { color: "#6EE7B7", scale: 2, align: "right" });
    });

    drawCardFooterPng(c);
  }

  return c.encodePngBuffer();
}

function buildFootballDraft(selection, metrics, dateStr, repoRoot, assetTagDate) {
  const angleId = String(selection.selected_angle_id || "01").padStart(2, "0");
  const topEntity = metrics.top_primary_entity || "Brighton Hove";
  const topScore = metrics.top_primary_score ?? 0;

  const leagueName = metrics.active_league_name || "Premier League";
  const leagueCode = metrics.active_league_code || "PL";
  const standings = metrics.active_league_standings || {};
  const dftTop3 = Array.isArray(standings.dft_top3) ? standings.dft_top3 : [];
  const dftBottom3 = Array.isArray(standings.dft_bottom3) ? standings.dft_bottom3 : [];
  const stdTop3 = Array.isArray(standings.std_top3) ? standings.std_top3 : [];
  const stdBottom3 = Array.isArray(standings.std_bottom3) ? standings.std_bottom3 : [];
  const wpTop3 = Array.isArray(standings.weak_points_top3) ? standings.weak_points_top3 : [];
  const wpBottom3 = Array.isArray(standings.weak_points_bottom3) ? standings.weak_points_bottom3 : [];

  const leaderObj = dftTop3[0] || { club: topEntity, dft_pts: topScore, std_pts: topScore, weak_points: 0 };
  const runnerUp = dftTop3[1] || { club: "nearest rival", dft_pts: topScore, std_pts: topScore, weak_points: 0 };
  const thirdClub = dftTop3[2] || runnerUp;
  const tailClub = dftBottom3[0] || { club: "the bottom club", dft_pts: 0, std_pts: 0, weak_points: 0 };
  const secondTailClub = dftBottom3[1] || tailClub;
  const stdLeader = stdTop3[0] || { club: topEntity, std_pts: topScore, dft_pts: topScore, weak_points: 0 };
  const stdRunnerUp = stdTop3[1] || null;

  const topWpClub =
    wpTop3[0] ||
    (metrics.top_weak_points_club
      ? { club: metrics.top_weak_points_club, weak_points: Number(metrics.maxWeakPoints ?? 0), std_pts: 0, dft_pts: 0 }
      : stdLeader);
  const lowestWpClub =
    wpBottom3[0] ||
    (metrics.lowest_weak_points_club
      ? { club: metrics.lowest_weak_points_club, weak_points: Number(metrics.minWeakPoints ?? 0), std_pts: 0, dft_pts: 0 }
      : leaderObj);

  const otherLeagues = (Array.isArray(metrics.leagues) ? metrics.leagues : []).filter(
    (l) => l.code !== leagueCode
  );
  const secondLeague = otherLeagues[0] || null;
  const gapTop2 = Math.max(0, Number(topScore) - Number(runnerUp.dft_pts ?? topScore));
  const gapTop3 = Math.max(0, Number(topScore) - Number(thirdClub.dft_pts ?? topScore));

  let title;
  let summary;
  let leadNarrative;
  let focusTag = "Two-Half Standings & Table Leaders";
  let chartRows = dftTop3.concat(dftBottom3.slice(0, 2));

  switch (angleId) {
    case "01": {
      focusTag = "Single-Day Breakout & Summit Surge";
      title = `${topEntity} Surges to ${topScore} Pts in ${leagueName} DFT Standings Ahead of ${runnerUp.club}`;
      summary = `${topEntity} sets the ${leagueName} two-half pace on ${topScore} points ahead of ${runnerUp.club} (${runnerUp.dft_pts} points).`;
      leadNarrative = `${topEntity} surges to the summit of the ${leagueName} (${leagueCode}) two-half standings with ${topScore} DFT points as of ${dateStr}, holding a ${gapTop2}-point edge over ${runnerUp.club} (${runnerUp.dft_pts} points). Meanwhile, ${stdLeader.club} leads the standard full-time table on ${stdLeader.std_pts} points.`;
      break;
    }
    case "02": {
      focusTag = "Baseline Deficit & Lower-Tier Regression";
      title = `${tailClub.club} Falls Behind Two-Half Pace in ${leagueName} on ${tailClub.dft_pts} DFT Points`;
      summary = `${tailClub.club} trails the ${leagueName} two-half table on ${tailClub.dft_pts} points as ${topEntity} leads on ${topScore} points.`;
      leadNarrative = `${tailClub.club} sits at the bottom of the ${leagueName} (${leagueCode}) two-half standings on ${tailClub.dft_pts} points as of ${dateStr}, trailing frontrunner ${topEntity} (${topScore} points) by ${Math.max(0, Number(topScore) - Number(tailClub.dft_pts ?? 0))} points. Across the wider split, ${stdLeader.club} paces the standard full-time table with ${stdLeader.std_pts} points.`;
      chartRows = dftBottom3.concat(dftTop3.slice(0, 2));
      break;
    }
    case "03": {
      focusTag = "Two-Half Stagnation & Deadlock Watch";
      title = `${tailClub.club} and ${secondTailClub.club} Stall in ${leagueName} Two-Half Table as ${topEntity} Holds ${topScore} Pts`;
      summary = `${tailClub.club} (${tailClub.dft_pts} pts) and ${secondTailClub.club} (${secondTailClub.dft_pts} pts) remain mired near the foot of the ${leagueName} DFT standings.`;
      leadNarrative = `Two-half point accumulation remains stalled at the foot of the ${leagueName} (${leagueCode}) table on ${dateStr}, with ${tailClub.club} (${tailClub.dft_pts} pts) and ${secondTailClub.club} (${secondTailClub.dft_pts} pts) unable to close the gap. At the top, ${topEntity} continues to pace the division on ${topScore} DFT points.`;
      chartRows = dftBottom3.concat(dftTop3.slice(0, 2));
      break;
    }
    case "04": {
      focusTag = "Pace Normalization & Half-Split Reversion";
      title = `${runnerUp.club} (${runnerUp.dft_pts} Pts) Tracks ${topEntity} (${topScore} Pts) as ${leagueName} Two-Half Pace Settles`;
      summary = `${runnerUp.club} sits on ${runnerUp.dft_pts} two-half points behind ${topEntity} (${topScore} points) in the ${leagueName} standings.`;
      leadNarrative = `Following recent matchday swings in the ${leagueName} (${leagueCode}), ${runnerUp.club} holds second place on ${runnerUp.dft_pts} DFT points as of ${dateStr}, trailing leader ${topEntity} (${topScore} points) by ${gapTop2} points. Standard full-time standings remain anchored by ${stdLeader.club} on ${stdLeader.std_pts} points.`;
      break;
    }
    case "05": {
      focusTag = "Cumulative Two-Half Consistency";
      title = `Quiet Two-Half Consistency Lifts ${thirdClub.club} (${thirdClub.dft_pts} Pts) Into ${leagueName} DFT Top Three`;
      summary = `${thirdClub.club} holds a ${leagueName} two-half podium spot on ${thirdClub.dft_pts} points alongside ${topEntity} and ${runnerUp.club}.`;
      leadNarrative = `Steady half-by-half accumulation keeps ${thirdClub.club} inside the ${leagueName} (${leagueCode}) two-half top three on ${thirdClub.dft_pts} points as of ${dateStr}, behind ${topEntity} (${topScore} pts) and ${runnerUp.club} (${runnerUp.dft_pts} pts). Across full-time results, ${stdLeader.club} leads on ${stdLeader.std_pts} STD points.`;
      break;
    }
    case "06": {
      focusTag = "Primary vs. Secondary Table Tension";
      title = `${topEntity} Ranks Top of ${leagueName} DFT (${topScore} Pts) Despite ${stdLeader.club}'s Full-Time Lead`;
      summary = `${topEntity} leads ${leagueName} two-half scoring on ${topScore} points while ${stdLeader.club} commands the standard full-time table (${stdLeader.std_pts} pts).`;
      leadNarrative = `${topEntity} claims first place in the ${leagueName} (${leagueCode}) two-half standings with ${topScore} DFT points on ${dateStr}, even as ${stdLeader.club} holds the conventional full-time lead on ${stdLeader.std_pts} points. The split underscores how two-half dominance differs from single-half or late-goal full-time wins.`;
      chartRows = dftTop3.slice(0, 3).concat(stdTop3.slice(0, 2));
      break;
    }
    case "07": {
      focusTag = "Inverse Divergence & Weak Points Gap";
      const wpVal = formatIntDelta(topWpClub.weak_points ?? 0);
      title = `Why ${topWpClub.club} Carries ${wpVal} Weak Points Gap in ${leagueName} Standings Split`;
      summary = `${topWpClub.club} posts a ${wpVal} Weak Points gap (${topWpClub.std_pts} STD vs. ${topWpClub.dft_pts} DFT) across ${leagueName} fixtures.`;
      leadNarrative = `A ${wpVal} Weak Points differential separates ${topWpClub.club}'s full-time total (${topWpClub.std_pts} STD pts) from its two-half tally (${topWpClub.dft_pts} DFT pts) in the ${leagueName} (${leagueCode}) as of ${dateStr}. Meanwhile, ${topEntity} tops the pure two-half table on ${topScore} points.`;
      chartRows = wpTop3.length ? wpTop3.concat(dftTop3.slice(0, 2)) : dftTop3;
      break;
    }
    case "08": {
      focusTag = "Half-Control Conversion Gap";
      const wpVal = formatIntDelta(topWpClub.weak_points ?? 0);
      title = `Single-Half Wins Separate ${stdLeader.club} (${stdLeader.std_pts} STD) From ${topEntity} (${topScore} DFT) in ${leagueName}`;
      summary = `${stdLeader.club} leads ${leagueName} full-time points (${stdLeader.std_pts}) while ${topEntity} sets the two-half standard (${topScore} DFT).`;
      leadNarrative = `Conversion between individual halves and full-time match outcomes divides the ${leagueName} (${leagueCode}) table on ${dateStr}: ${stdLeader.club} tops the standard table on ${stdLeader.std_pts} points while ${topEntity} leads two-half points on ${topScore}, with ${topWpClub.club} logging the widest Weak Points cushion at ${wpVal} WP.`;
      break;
    }
    case "09": {
      focusTag = "Two-Half Discipline & Containment";
      const lowWpVal = formatIntDelta(lowestWpClub.weak_points ?? 0);
      title = `Two-Half Discipline Powers ${topEntity} (${topScore} DFT Pts) at Summit of ${leagueName}`;
      summary = `${topEntity} leads ${leagueName} two-half control on ${topScore} points, while ${lowestWpClub.club} posts the tightest Weak Points margin (${lowWpVal} WP).`;
      leadNarrative = `Sustained two-half discipline keeps ${topEntity} atop the ${leagueName} (${leagueCode}) DFT standings with ${topScore} points as of ${dateStr}. On the Weak Points index, ${lowestWpClub.club} registers the lowest differential at ${lowWpVal} WP, reflecting tight alignment between half control and final results.`;
      break;
    }
    case "10": {
      focusTag = "Dual-Table Benchmark";
      title = `${topEntity} (${topScore} DFT) and ${stdLeader.club} (${stdLeader.std_pts} STD) Anchor ${leagueName} Pace`;
      summary = `${topEntity} leads ${leagueName} two-half points (${topScore}) alongside full-time table leader ${stdLeader.club} (${stdLeader.std_pts} pts).`;
      leadNarrative = `Top-tier performance across the ${leagueName} (${leagueCode}) on ${dateStr} centers on ${topEntity} in the two-half standings (${topScore} DFT pts) and ${stdLeader.club} in the conventional table (${stdLeader.std_pts} STD pts), setting the benchmark ahead of ${runnerUp.club} (${runnerUp.dft_pts} DFT pts).`;
      break;
    }
    case "11": {
      focusTag = "Cross-League European Sweep";
      title = secondLeague
        ? `${leagueName} (${topEntity}) and ${secondLeague.name} (${secondLeague.dft_leader}) Lead European DFT Standings`
        : `Two-Half Sweeps Reshape ${leagueName} DFT Table Behind ${topEntity} (${topScore} Pts)`;
      summary = `${topEntity} (${topScore} pts) paces ${leagueName} two-half standings alongside fellow European league leaders on ${dateStr}.`;
      leadNarrative = secondLeague
        ? `Across Europe's tracked top-flight divisions on ${dateStr}, ${topEntity} sets the ${leagueName} (${leagueCode}) two-half pace on ${topScore} DFT points while ${secondLeague.dft_leader} leads ${secondLeague.name} on ${secondLeague.dft_leader_pts} DFT points.`
        : `Two-half sweeps shape the ${leagueName} (${leagueCode}) standings on ${dateStr}, with ${topEntity} leading on ${topScore} DFT points ahead of ${runnerUp.club} (${runnerUp.dft_pts} pts).`;
      break;
    }
    case "12": {
      focusTag = "Top-Four Matchday Swing";
      title = `Top-Three Standings Swing Between ${topEntity}, ${runnerUp.club}, and ${thirdClub.club} in ${leagueName}`;
      summary = `${topEntity} (${topScore} pts), ${runnerUp.club} (${runnerUp.dft_pts} pts), and ${thirdClub.club} (${thirdClub.dft_pts} pts) headline ${leagueName} DFT race.`;
      leadNarrative = `Key standings swings in the ${leagueName} (${leagueCode}) leave ${topEntity} (${topScore} pts), ${runnerUp.club} (${runnerUp.dft_pts} pts), and ${thirdClub.club} (${thirdClub.dft_pts} pts) separated by ${gapTop3} points at the top of the two-half table as of ${dateStr}.`;
      break;
    }
    case "13": {
      focusTag = "Top-Tier Margin Compression";
      title = `${gapTop3}-Point Gap Separates Top Three in ${leagueName} DFT Standings Behind ${topEntity}`;
      summary = `Only ${gapTop3} points separate ${topEntity} (${topScore} pts), ${runnerUp.club} (${runnerUp.dft_pts} pts), and ${thirdClub.club} (${thirdClub.dft_pts} pts).`;
      leadNarrative = `A tight ${gapTop3}-point margin compresses the top three of the ${leagueName} (${leagueCode}) two-half standings on ${dateStr}, with ${topEntity} on ${topScore} points, ${runnerUp.club} on ${runnerUp.dft_pts}, and ${thirdClub.club} on ${thirdClub.dft_pts}.`;
      break;
    }
    case "14": {
      focusTag = "Bottom-Tier Drag Watch";
      title = `${tailClub.club} and ${secondTailClub.club} Anchor Bottom of ${leagueName} DFT Table on ${tailClub.dft_pts} Pts`;
      summary = `${tailClub.club} (${tailClub.dft_pts} pts) and ${secondTailClub.club} (${secondTailClub.dft_pts} pts) sit at the foot of the ${leagueName} two-half table.`;
      leadNarrative = `Persistent two-half deficits keep ${tailClub.club} (${tailClub.dft_pts} pts) and ${secondTailClub.club} (${secondTailClub.dft_pts} pts) anchored at the bottom of the ${leagueName} (${leagueCode}) DFT standings as of ${dateStr}, while ${topEntity} sets the pace on ${topScore} points.`;
      chartRows = dftBottom3.concat(dftTop3.slice(0, 2));
      break;
    }
    case "15": {
      focusTag = "Podium Tier Crossover";
      title = `${runnerUp.club} (${runnerUp.dft_pts} Pts) Pressures ${topEntity} (${topScore} Pts) in ${leagueName} DFT Top Tier`;
      summary = `${runnerUp.club} holds second in ${leagueName} two-half points (${runnerUp.dft_pts}), just ${gapTop2} points behind ${topEntity}.`;
      leadNarrative = `Strong two-half accumulation places ${runnerUp.club} on ${runnerUp.dft_pts} DFT points in the ${leagueName} (${leagueCode}) as of ${dateStr}, within ${gapTop2} points of frontrunner ${topEntity} (${topScore} points) and ahead of ${thirdClub.club} (${thirdClub.dft_pts} pts).`;
      break;
    }
    case "16": {
      focusTag = "Second-Half Depth & Resilience";
      title = `Two-Half Depth Keeps ${topEntity} (${topScore} Pts) Clear of ${leagueName} Chasing Pack`;
      summary = `${topEntity} maintains a ${gapTop2}-point two-half lead in ${leagueName} on ${topScore} points ahead of ${runnerUp.club}.`;
      leadNarrative = `Consistent execution across both halves keeps ${topEntity} clear at the top of the ${leagueName} (${leagueCode}) DFT standings with ${topScore} points on ${dateStr}, holding a ${gapTop2}-point buffer over ${runnerUp.club} (${runnerUp.dft_pts} points).`;
      break;
    }
    case "17": {
      focusTag = "Tactical Half-Split Shift";
      title = `Half-By-Half Efficiency Reshapes ${leagueName} Table Around ${topEntity} and ${stdLeader.club}`;
      summary = `${topEntity} (${topScore} DFT) and ${stdLeader.club} (${stdLeader.std_pts} STD) highlight tactical splits in ${leagueName}.`;
      leadNarrative = `Contrasting half-by-half profiles define the ${leagueName} (${leagueCode}) standings on ${dateStr}, where ${topEntity} leads two-half points on ${topScore} while ${stdLeader.club} tops full-time points on ${stdLeader.std_pts}.`;
      break;
    }
    case "18": {
      focusTag = "Structural Table Accountability";
      title = `Weak Points Audit Highlights ${topWpClub.club} (${formatIntDelta(topWpClub.weak_points)} WP) in ${leagueName}`;
      summary = `Weak Points tracking shows ${topWpClub.club} at ${formatIntDelta(topWpClub.weak_points)} WP in the ${leagueName} standings as of ${dateStr}.`;
      leadNarrative = `Auditing full-time points against two-half tallies in the ${leagueName} (${leagueCode}) on ${dateStr} spotlights ${topWpClub.club} at ${formatIntDelta(topWpClub.weak_points)} WP (${topWpClub.std_pts} STD vs. ${topWpClub.dft_pts} DFT), while ${topEntity} leads pure two-half scoring on ${topScore} points.`;
      chartRows = wpTop3.length ? wpTop3.concat(dftTop3.slice(0, 2)) : dftTop3;
      break;
    }
    case "19": {
      focusTag = "Two-Half Sweep Milestone";
      title = `${topEntity} Reaches ${topScore} DFT Points to Lead ${leagueName} Two-Half Standings`;
      summary = `${topEntity} hits ${topScore} two-half points to lead ${leagueName} ahead of ${runnerUp.club} (${runnerUp.dft_pts} pts).`;
      leadNarrative = `${topEntity} reaches ${topScore} DFT points in the ${leagueName} (${leagueCode}) two-half standings as of ${dateStr}, pacing the league ahead of ${runnerUp.club} (${runnerUp.dft_pts} points) and ${thirdClub.club} (${thirdClub.dft_pts} points).`;
      break;
    }
    case "20": {
      focusTag = "Late-Half Point Swing Watch";
      title = `Single-Half Volatility Separates ${stdLeader.club} and ${topEntity} in ${leagueName} Race`;
      summary = `Late-match and single-half swings keep ${stdLeader.club} (${stdLeader.std_pts} STD) ahead of ${topEntity} (${topScore} DFT) in ${leagueName}.`;
      leadNarrative = `Decisive single-half swings continue to separate ${leagueName} (${leagueCode}) contenders on ${dateStr}, leaving ${stdLeader.club} atop the standard table on ${stdLeader.std_pts} points while ${topEntity} leads two-half scoring on ${topScore} DFT points.`;
      break;
    }
    case "21": {
      focusTag = "Progressive Two-Half Trajectory";
      title = `${topEntity} Two-Half Trajectory Outpaces ${leagueName} Field at ${topScore} DFT Points`;
      summary = `${topEntity} sustains its ${leagueName} two-half trajectory on ${topScore} points ahead of ${runnerUp.club}.`;
      leadNarrative = `${topEntity}'s cumulative two-half trajectory outpaces the ${leagueName} (${leagueCode}) field at ${topScore} DFT points as of ${dateStr}, staying ${gapTop2} points clear of ${runnerUp.club} (${runnerUp.dft_pts} points).`;
      break;
    }
    case "22": {
      focusTag = "Midweek Standings Inflection";
      title = `Midweek Telemetry: ${topEntity} (${topScore} DFT) vs. ${stdLeader.club} (${stdLeader.std_pts} STD) in ${leagueName}`;
      summary = `Midweek standings check shows ${topEntity} leading ${leagueName} DFT (${topScore} pts) while ${stdLeader.club} leads STD (${stdLeader.std_pts} pts).`;
      leadNarrative = `Midweek standings telemetry across the ${leagueName} (${leagueCode}) on ${dateStr} places ${topEntity} first on two-half points (${topScore} DFT) ahead of ${runnerUp.club} (${runnerUp.dft_pts}), while ${stdLeader.club} anchors the full-time table on ${stdLeader.std_pts} STD points.`;
      break;
    }
    case "23": {
      focusTag = "Weekly Friday Rollover Anchor";
      title = `Weekly Football Rollover: ${topEntity} (${topScore} DFT) and ${stdLeader.club} (${stdLeader.std_pts} STD) Lead ${leagueName}`;
      summary = `Weekly Friday rollover confirms ${topEntity} atop ${leagueName} DFT (${topScore} pts) and ${stdLeader.club} atop STD (${stdLeader.std_pts} pts).`;
      leadNarrative = `Closing the weekly rollover window on ${dateStr}, ${topEntity} anchors the ${leagueName} (${leagueCode}) two-half standings on ${topScore} DFT points while ${stdLeader.club} leads the standard full-time table on ${stdLeader.std_pts} points.`;
      break;
    }
    case "24": {
      focusTag = "Summit Defense & Title Pace";
      title = `${topEntity} Defends ${leagueName} DFT Summit on ${topScore} Points Against ${runnerUp.club}`;
      summary = `${topEntity} defends first place in ${leagueName} two-half standings (${topScore} pts) ahead of ${runnerUp.club} (${runnerUp.dft_pts} pts).`;
      leadNarrative = `${topEntity} successfully defends top spot in the ${leagueName} (${leagueCode}) two-half standings on ${dateStr} with ${topScore} DFT points, keeping ${runnerUp.club} (${runnerUp.dft_pts} pts) and ${thirdClub.club} (${thirdClub.dft_pts} pts) in pursuit.`;
      break;
    }
    case "25": {
      focusTag = "Cumulative Two-Half Index";
      title = `Cumulative Two-Half Index: ${topEntity} Sets ${leagueName} Pace on ${topScore} DFT Points`;
      summary = `${topEntity} sets the cumulative ${leagueName} two-half pace on ${topScore} points ahead of ${runnerUp.club}.`;
      leadNarrative = `Cumulative two-half telemetry across the ${leagueName} (${leagueCode}) as of ${dateStr} shows ${topEntity} setting the pace on ${topScore} DFT points (${formatIntDelta(leaderObj.weak_points ?? 0)} WP), ahead of ${runnerUp.club} (${runnerUp.dft_pts} points).`;
      break;
    }
    case "26": {
      focusTag = "Quiet-Cycle Deep Dive: +WP Overperformance";
      const wpVal = formatIntDelta(topWpClub.weak_points ?? 0);
      title = `Deep Lens: How ${topWpClub.club} Builds ${wpVal} WP Margin in ${leagueName} Standings`;
      summary = `Deep telemetry review shows ${topWpClub.club} at ${wpVal} WP while ${topEntity} leads ${leagueName} DFT on ${topScore} pts.`;
      leadNarrative = `Stepping away from headline match recaps on ${dateStr}, structural telemetry in ${leagueName} (${leagueCode}) highlights ${topWpClub.club} at ${wpVal} WP (${topWpClub.std_pts} STD vs. ${topWpClub.dft_pts} DFT), contrasting with ${topEntity}'s ${topScore}-point DFT benchmark.`;
      chartRows = wpTop3.length ? wpTop3.concat(dftTop3.slice(0, 2)) : dftTop3;
      break;
    }
    case "27": {
      focusTag = "Quiet-Cycle Deep Dive: -WP Efficiency Leak";
      const lowWpVal = formatIntDelta(lowestWpClub.weak_points ?? 0);
      title = `Deep Lens: Half-Control vs. Full-Time Conversion Around ${lowestWpClub.club} (${lowWpVal} WP) in ${leagueName}`;
      summary = `${lowestWpClub.club} logs ${lowWpVal} WP in ${leagueName} as ${stdLeader.club} leads full-time points (${stdLeader.std_pts}).`;
      leadNarrative = `Examining half-to-full-time conversion across ${leagueName} (${leagueCode}) on ${dateStr} puts ${lowestWpClub.club} in focus at ${lowWpVal} WP, alongside ${stdLeader.club} (${stdLeader.std_pts} STD) and ${topEntity} (${topScore} DFT).`;
      break;
    }
    case "28": {
      focusTag = "Quiet-Cycle Deep Dive: Cross-League Comparison";
      const peerText = otherLeagues.slice(0, 3).map((l) => `${l.name} (${l.dft_leader}, ${l.dft_leader_pts} DFT)`).join(", ");
      title = `Cross-League Lens: ${leagueName} (${topEntity}) Benchmarked Against Peer Divisions`;
      summary = `${topEntity} (${topScore} DFT) anchors ${leagueName} alongside ${peerText || "peer divisions"}.`;
      leadNarrative = `Comparing ${leagueName} (${leagueCode}) against peer divisions on ${dateStr} places ${topEntity} on ${topScore} DFT points and ${stdLeader.club} on ${stdLeader.std_pts} STD points` + (peerText ? `, alongside leaders in ${peerText}.` : ".");
      break;
    }
    case "29": {
      focusTag = "Weekly Synthesis: Two-Half & Full-Time Balance";
      title = `Weekly Telemetry Synthesis: ${topEntity} (${topScore} DFT) and ${stdLeader.club} (${stdLeader.std_pts} STD) in ${leagueName}`;
      summary = `Weekly synthesis pairs ${topEntity} (${topScore} DFT) and ${stdLeader.club} (${stdLeader.std_pts} STD) across ${leagueName}.`;
      leadNarrative = `A weekly synthesis of ${leagueName} (${leagueCode}) through ${dateStr} shows ${topEntity} pacing two-half control on ${topScore} points while ${stdLeader.club} anchors the full-time standings on ${stdLeader.std_pts} points and ${runnerUp.club} holds ${runnerUp.dft_pts} DFT points.`;
      break;
    }
    case "30": {
      focusTag = "Weekly Synthesis: Weak Points & Conversion Audit";
      const topWpFmt = formatIntDelta(topWpClub.weak_points ?? 0);
      const lowWpFmt = formatIntDelta(lowestWpClub.weak_points ?? 0);
      const hasDistinctWp = lowestWpClub.club && lowestWpClub.club !== topWpClub.club;
      const leaderNote =
        topEntity && topEntity !== topWpClub.club && topEntity !== lowestWpClub.club
          ? `, alongside DFT frontrunner ${topEntity} (${topScore} DFT)`
          : "";

      title = hasDistinctWp
        ? `Weekly Synthesis: Weak Points Spread Between ${topWpClub.club} (${topWpFmt} WP) and ${lowestWpClub.club} (${lowWpFmt} WP)`
        : `Weekly Synthesis: Weak Points & Conversion Audit Around ${topWpClub.club} (${topWpFmt} WP) in ${leagueName}`;
      summary = hasDistinctWp
        ? `Weekly synthesis contrasts Weak Points margins for ${topWpClub.club} (${topWpFmt} WP) and ${lowestWpClub.club} (${lowWpFmt} WP) in ${leagueName}.`
        : `Weekly synthesis reviews Weak Points margins around ${topWpClub.club} (${topWpFmt} WP) in ${leagueName}.`;
      leadNarrative = hasDistinctWp
        ? `Weekly accountability audit of the ${leagueName} (${leagueCode}) through ${dateStr} contrasts ${topWpClub.club} (${topWpFmt} WP) against ${lowestWpClub.club} (${lowWpFmt} WP)${leaderNote}.`
        : `Weekly accountability audit of the ${leagueName} (${leagueCode}) through ${dateStr} examines ${topWpClub.club} (${topWpFmt} WP)${leaderNote}.`;
      chartRows = wpTop3.length ? wpTop3.concat(dftTop3.slice(0, 2)) : dftTop3;
      break;
    }
    case "31":
    default: {
      focusTag = "Cycle Benchmark: Key Table Thresholds";
      title = `Table Benchmark: ${topEntity} (${topScore} DFT) Ahead of ${runnerUp.club} & ${thirdClub.club} in ${leagueName}`;
      summary = `${topEntity} (${topScore} DFT) leads ${runnerUp.club} (${runnerUp.dft_pts}) and ${thirdClub.club} (${thirdClub.dft_pts}) in ${leagueName}.`;
      leadNarrative = `Key table benchmarks in ${leagueName} (${leagueCode}) through ${dateStr} show ${topEntity} on ${topScore} DFT points ahead of ${runnerUp.club} (${runnerUp.dft_pts}) and ${thirdClub.club} (${thirdClub.dft_pts}), with ${stdLeader.club} on ${stdLeader.std_pts} STD points.`;
      break;
    }
  }

  const dftPodiumText = dftTop3.length
    ? formatList(
        dftTop3,
        (c, idx) => `${idx + 1}. ${c.club} (${c.dft_pts} pts, ${formatIntDelta(c.weak_points ?? 0)} WP)`
      )
    : `${topEntity} (${topScore} pts)`;

  const p1 =
    `At the top of the ${leagueName} two-half standings, the leading trio sits at ${dftPodiumText}. ` +
    `${topEntity} holds a ${gapTop2}-point cushion over ${runnerUp.club}` +
    (thirdClub ? ` and leads third-placed ${thirdClub.club} by ${gapTop3} points.` : ".");

  const stdTopText = stdTop3.length
    ? formatList(stdTop3, (c) => `${c.club} (${c.std_pts} pts, ${formatIntDelta(c.weak_points ?? 0)} WP)`)
    : `${stdLeader.club} (${stdLeader.std_pts} pts)`;

  const wpTopText = wpTop3.length
    ? formatList(
        wpTop3,
        (c) => `${c.club} (${formatIntDelta(c.weak_points)} WP: ${c.std_pts} STD vs ${c.dft_pts} DFT)`
      )
    : "";

  const wpLowText =
    lowestWpClub && (!topWpClub || lowestWpClub.club !== topWpClub.club)
      ? ` while ${lowestWpClub.club} posts the lowest Weak Points tally at ${formatIntDelta(lowestWpClub.weak_points)} WP`
      : "";

  const p2 =
    `The standard full-time standings present a contrasting picture, led by ${stdTopText}. ` +
    (stdRunnerUp
      ? `${stdLeader.club} stays ${Math.max(0, Number(stdLeader.std_pts ?? 0) - Number(stdRunnerUp.std_pts ?? 0))} points clear of ${stdRunnerUp.club} in full-time points, `
      : "") +
    (wpTopText
      ? `and Weak Points (STD minus DFT) show the largest positive cushions on ${wpTopText}${wpLowText}, reflecting points collected from draws or single-half wins.`
      : `showing how clubs that close out full matches can hold higher standard totals even when half-by-half tallies distribute points differently.`);

  const tailText = dftBottom3.length
    ? formatList(dftBottom3, (c) => `${c.club} (${c.dft_pts} pts, ${formatIntDelta(c.weak_points ?? 0)} WP)`)
    : `${tailClub.club} (${tailClub.dft_pts} pts)`;

  const stdTailText = stdBottom3.length
    ? formatList(stdBottom3, (c) => `${c.club} (${c.std_pts} pts)`)
    : "";

  const p3 =
    `At the opposite end of the ${leagueName} two-half table, ${tailText} sit under sustained points pressure` +
    (stdTailText ? `, while ${stdTailText} occupy the lower full-time spots.` : ".");

  const crossLeagueText = otherLeagues.slice(0, 7).length
    ? formatList(
        otherLeagues.slice(0, 7),
        (l) => {
          const wpNote =
            l.top_weak_points_club && Number.isFinite(Number(l.top_weak_points))
              ? `; max WP: ${l.top_weak_points_club} ${formatIntDelta(l.top_weak_points)}`
              : "";
          return `${l.name} (${l.dft_leader} on ${l.dft_leader_pts} two-half pts; ${l.std_leader} on ${l.std_leader_pts} full-time pts${wpNote})`;
        }
      )
    : "";

  const p4 = crossLeagueText
    ? `Across other tracked top-flight competitions on ${dateStr}, table leaders include ${crossLeagueText}.`
    : `Match tallies across tracked domestic leagues continue to update alongside ${leagueName} as fixtures conclude.`;

  let imageSrc = FOOTBALL_FALLBACK_BANNER;
  const cardStamp = assetTagDate || dateStr;
  try {
    const relCardPath = path.posix.join("assets", "cards", `ftb-${cardStamp}.png`);
    const absCardPath = path.join(repoRoot || ".", "assets", "cards", `ftb-${cardStamp}.png`);
    const pngBuffer = generateFootballTelemetryCardPng({
      dateStr,
      angleId,
      leagueName,
      leagueCode,
      focusTag,
      headline: title,
      rows: chartRows,
      otherLeagues
    });
    fs.mkdirSync(path.dirname(absCardPath), { recursive: true });
    fs.writeFileSync(absCardPath, pngBuffer);
    imageSrc = `${FOOTBALL_REPO_RAW_BASE}/${relCardPath}`;
  } catch (err) {
    console.warn(`Warning: Could not write Football telemetry PNG card: ${err.message}`);
  }

  return {
    title,
    summary,
    leadNarrative,
    storyBody: [p1, p2, p3, p4],
    labels: [...new Set([
      "News Report",
      "Diploman Times",
      "Football Tally",
      leagueCode,
      `Angle ${angleId}`
    ])],
    featuredImage: {
      src: imageSrc,
      alt: `${leagueName} Football Tally Telemetry — ${dateStr}`,
      target_url: DIPLOMAN_TIMES_URL
    }
  };
}

function buildGovernanceDraft(selection, metrics, effectiveDataDate, repoRoot, runDateStr = "") {
  const primaryKey = "PSI";
  const secondaryKey = "SIS";
  const metricLabel = "Policy Signal Index";
  const secLabel = "State Instability Score";
  const verticalTag = "Governance Score";

  const dateStr = effectiveDataDate;
  const checkDate = runDateStr || effectiveDataDate;
  const angleId = String(selection.selected_angle_id || "01").padStart(2, "0");
  const jurisdictions = Array.isArray(metrics.jurisdictions) ? metrics.jurisdictions : [];
  const registry = loadGovernorsRegistry(repoRoot);
  const rollup = getWeekendRollupBlock(selection, metrics, primaryKey, secondaryKey, checkDate);

  const formatExecTitle = (stateName) => {
    const gov = lookupGovernor(registry, stateName);
    if (!gov) return `${stateName} Administration`;
    return `${gov.title === "Minister" ? "Minister" : "Governor"} ${gov.executive}`;
  };

  // SATURDAY WEEKLY & SUNDAY MONTHLY CHART-TOPPERS DISPATCHES
  if (rollup.isWeekendSummary) {
    const r1 = rollup.top3[0] || rollup.rows[0] || { entity: "Lagos", weekly_primary_avg: 0, monthly_primary_cumulative: 0, monthly_primary_avg: 0, latest_primary: 0, weekly_primary_net_delta: 0, monthly_primary_net_delta: 0 };
    const r2 = rollup.top3[1] || rollup.rows[1] || r1;
    const r3 = rollup.top3[2] || rollup.rows[2] || r2;

    const isWeekly = rollup.summaryKind === "weekly";
    const featuredState =
      angleId === "27" || angleId === "30"
        ? (rollup.topSecondary && rollup.topSecondary.entity) || r1.entity
        : angleId === "28"
          ? (rollup.topClimber && rollup.topClimber.entity) || r1.entity
          : r1.entity;

    const govEntry = lookupGovernor(registry, featuredState) || lookupGovernor(registry, "Lagos");
    const govImageSrc = (govEntry && govEntry.src) || GOVERNANCE_FALLBACK_BANNER;
    const govAlt = (govEntry && govEntry.alt) || `${featuredState} ${verticalTag} Telemetry`;
    const govAriaLabel = (govEntry && govEntry.aria_label) || `${featuredState} Governance Policy Intelligence`;
    const govExecutiveName = formatExecTitle(featuredState);

    const regionalSourceRows =
      jurisdictions.length > 0
        ? jurisdictions
        : rollup.rows.map((row) => ({
            entity: row.entity,
            zone: row.zone,
            PSI: isWeekly ? row.weekly_primary_avg : row.monthly_primary_avg,
            SIS: isWeekly ? row.weekly_secondary_avg : row.monthly_secondary_avg
          }));

    let title;
    let summary;
    let leadNarrative;

    if (isWeekly) {
      const w1Avg = formatNum(r1.weekly_primary_avg ?? 0, 2);
      const w2Avg = formatNum(r2.weekly_primary_avg ?? 0, 2);
      const w3Avg = formatNum(r3.weekly_primary_avg ?? 0, 2);
      const climber = rollup.topClimber || r1;
      const climberDelta = formatDelta(climber.weekly_primary_net_delta ?? 0);

      if (angleId === "27") {
        title = `Weekly Governance Chart-Toppers (${rollup.isoWeek}): ${rollup.topSecondary.entity} (${formatNum(rollup.topSecondary.weekly_secondary_avg ?? 0, 2)} Avg SIS) & Stability Spread`;
        summary = `Weekly ${rollup.isoWeek} review contrasts ${rollup.topSecondary.entity} (${formatNum(rollup.topSecondary.weekly_secondary_avg ?? 0, 2)} avg SIS) with PSI chart-topper ${r1.entity} (${w1Avg} avg PSI).`;
        leadNarrative = `Reviewing the ${rollup.daysTracked}-session trading week (${rollup.startDate} to ${rollup.endDate}, ${rollup.isoWeek}), ${rollup.topSecondary.entity} (${formatExecTitle(rollup.topSecondary.entity)}) posted the highest weekly ${secLabel} average at ${formatNum(rollup.topSecondary.weekly_secondary_avg ?? 0, 2)} SIS, contrasting with federation-low instability pressure in ${rollup.lowestSecondary.entity} (${formatNum(rollup.lowestSecondary.weekly_secondary_avg ?? 0, 2)} avg SIS) while ${r1.entity} led the weekly ${metricLabel} chart at ${w1Avg} PSI.`;
      } else if (angleId === "28") {
        title = `Weekly Governance Chart-Toppers (${rollup.isoWeek}): ${climber.entity} (${climberDelta} Net) & ${r1.entity} (${w1Avg} Avg PSI) Lead`;
        summary = `${r1.entity} (${w1Avg} avg PSI) tops the ${rollup.isoWeek} Governance Score chart while ${climber.entity} posts the sharpest weekly gain (${climberDelta}).`;
        leadNarrative = `Weekly executive performance across ${rollup.isoWeek} (ending ${rollup.endDate}) puts ${r1.entity} (${formatExecTitle(r1.entity)}) at the summit on a ${w1Avg} PSI weekly average, while ${climber.entity} (${formatExecTitle(climber.entity)}) delivered the week's strongest net upward climb at ${climberDelta} PSI across the 37-jurisdiction board.`;
      } else {
        title = `Weekly Governance Chart-Toppers (${rollup.isoWeek}): ${r1.entity} (${w1Avg} Avg PSI) Ahead of ${r2.entity} & ${r3.entity}`;
        summary = `${r1.entity} (${w1Avg} avg PSI), ${r2.entity} (${w2Avg}), and ${r3.entity} (${w3Avg}) headline the ${rollup.isoWeek} Governance Score chart-toppers.`;
        leadNarrative = `Closing the ${rollup.daysTracked}-session week (${rollup.startDate} to ${rollup.endDate}, ${rollup.isoWeek}), ${r1.entity} (${formatExecTitle(r1.entity)}) tops the 37-jurisdiction Governance Score weekly chart with a ${w1Avg} PSI average, ahead of ${r2.entity} (${w2Avg} PSI) and ${r3.entity} (${w3Avg} PSI).`;
      }

      const top3WeeklyText = formatList(
        rollup.top3,
        (row, idx) =>
          `${idx + 1}. ${row.entity} (${formatNum(row.weekly_primary_avg, 2)} weekly avg PSI, ${formatDelta(row.weekly_primary_net_delta)} net, ${formatNum(row.latest_primary, 1)} Fri close)`
      );
      const trailWeeklyText = formatList(
        rollup.trailing3,
        (row) => `${row.entity} (${formatNum(row.weekly_primary_avg, 2)} avg PSI, ${formatDelta(row.weekly_primary_net_delta)})`
      );

      const p1 =
        `Across the ${rollup.isoWeek} weekly leaderboard, the top three chart-toppers rank at ${top3WeeklyText}. ` +
        `${climber.entity} recorded the sharpest weekly net PSI gain at ${climberDelta} across the ${rollup.daysTracked} active sessions.`;
      const p2 =
        `On the weekly ${secLabel} watch, upper averages were logged in ${rollup.topSecondary.entity} (${formatNum(rollup.topSecondary.weekly_secondary_avg ?? 0, 2)} avg SIS) and ${rollup.secondSecondary.entity} (${formatNum(rollup.secondSecondary.weekly_secondary_avg ?? 0, 2)} avg SIS), while ${rollup.lowestSecondary.entity} held the lowest weekly average at ${formatNum(rollup.lowestSecondary.weekly_secondary_avg ?? 0, 2)} SIS.`;
      const p3 =
        `Lower-ranked jurisdictions across the ${rollup.isoWeek} weekly average table include ${trailWeeklyText}, illustrating the full spread between chart-toppers and trailing administrations.`;
      const p4 =
        buildRegionalMeanSentence(regionalSourceRows, {
          primaryKeys: [primaryKey, "psi", "psi_score", "score", "primary_score"],
          secondaryKeys: [secondaryKey, "sis", "sis_score", "secondary_score"],
          primaryUnit: primaryKey,
          secondaryUnit: secondaryKey,
          entityLabel: "jurisdictions"
        }) +
        ` Full weekly chart-toppers and executive tables are archived on <a href="${GOVERNANCE_SUBDOMAIN_URL}/">Diploman Governance Score</a>.`;

      return {
        state: featuredState,
        executive: govExecutiveName,
        title,
        summary,
        leadNarrative,
        storyBody: [p1, p2, p3, p4],
        labels: [...new Set(["News Report", "Diploman Times", verticalTag, "Weekly Chart Toppers", rollup.isoWeek, featuredState])],
        featuredImage: {
          src: govImageSrc,
          alt: govAlt,
          aria_label: govAriaLabel,
          target_url: DIPLOMAN_TIMES_URL
        }
      };
    } else {
      // SUNDAY MONTHLY CUMULATIVE CHART-TOPPERS
      const m1Cum = formatNum(r1.monthly_primary_cumulative ?? 0, 1);
      const m1Avg = formatNum(r1.monthly_primary_avg ?? 0, 2);
      const m2Cum = formatNum(r2.monthly_primary_cumulative ?? 0, 1);
      const m3Cum = formatNum(r3.monthly_primary_cumulative ?? 0, 1);
      const climber = rollup.topClimber || r1;
      const climberDelta = formatDelta(climber.monthly_primary_net_delta ?? 0);

      if (angleId === "30") {
        title = `${rollup.monthLabel} Cumulative Chart-Toppers: ${rollup.topSecondary.entity} (${formatNum(rollup.topSecondary.monthly_secondary_cumulative ?? 0, 1)} SIS Pts) & Stability Watch`;
        summary = `${rollup.monthLabel} MTD cumulative audit contrasts ${rollup.topSecondary.entity} (${formatNum(rollup.topSecondary.monthly_secondary_cumulative ?? 0, 1)} SIS pts) against PSI leader ${r1.entity} (${m1Cum} PSI pts).`;
        leadNarrative = `Auditing month-to-date cumulative telemetry across ${rollup.daysTracked} active sessions in ${rollup.monthLabel} (${rollup.startDate} through ${rollup.endDate}), ${rollup.topSecondary.entity} (${formatExecTitle(rollup.topSecondary.entity)}) leads cumulative ${secLabel} totals at ${formatNum(rollup.topSecondary.monthly_secondary_cumulative ?? 0, 1)} SIS points, while ${r1.entity} commands the cumulative ${metricLabel} table with ${m1Cum} PSI points.`;
      } else if (angleId === "31") {
        title = `${rollup.monthLabel} Cumulative Chart-Toppers: ${r1.entity} (${m1Cum} PSI Pts) & ${climber.entity} (${climberDelta} Net) Set MTD Pace`;
        summary = `Through ${rollup.daysTracked} sessions in ${rollup.monthLabel}, ${r1.entity} (${m1Cum} cumulative PSI pts) and ${climber.entity} (${climberDelta} net) pace the 37 jurisdictions.`;
        leadNarrative = `Benchmarking cumulative governance output across ${rollup.daysTracked} tracked days in ${rollup.monthLabel} through ${rollup.endDate}, ${r1.entity} (${formatExecTitle(r1.entity)}) holds first place with ${m1Cum} cumulative PSI points (${m1Avg} daily avg) as ${climber.entity} (${formatExecTitle(climber.entity)}) posts the month's sharpest net gain at ${climberDelta} PSI.`;
      } else {
        title = `${rollup.monthLabel} Cumulative Chart-Toppers: ${r1.entity} (${m1Cum} PSI Pts) Leads ${r2.entity} & ${r3.entity}`;
        summary = `${r1.entity} (${m1Cum} cumulative PSI pts), ${r2.entity} (${m2Cum}), and ${r3.entity} (${m3Cum}) top the ${rollup.monthLabel} MTD Governance Score chart.`;
        leadNarrative = `Compiling all ${rollup.daysTracked} active sessions in ${rollup.monthLabel} (${rollup.startDate} through ${rollup.endDate}), ${r1.entity} (${formatExecTitle(r1.entity)}) leads the 37-jurisdiction cumulative Governance Score leaderboard with ${m1Cum} PSI points (${m1Avg} daily avg), ahead of ${r2.entity} (${m2Cum} pts) and ${r3.entity} (${m3Cum} pts).`;
      }

      const top3MonthlyText = formatList(
        rollup.top3,
        (row, idx) =>
          `${idx + 1}. ${row.entity} (${formatNum(row.monthly_primary_cumulative, 1)} cumulative PSI pts, ${formatNum(row.monthly_primary_avg, 2)} daily avg, ${formatDelta(row.monthly_primary_net_delta)} MTD net)`
      );
      const trailMonthlyText = formatList(
        rollup.trailing3,
        (row) => `${row.entity} (${formatNum(row.monthly_primary_cumulative, 1)} cumulative PSI pts, ${formatNum(row.monthly_primary_avg, 2)} daily avg)`
      );

      const p1 =
        `Across ${rollup.daysTracked} tracked sessions in ${rollup.monthLabel}, the cumulative chart-toppers stand at ${top3MonthlyText}. ` +
        `${climber.entity} holds the strongest month-to-date net climb at ${climberDelta} PSI.`;
      const p2 =
        `On the cumulative ${secLabel} ledger, highest month-to-date totals sit in ${rollup.topSecondary.entity} (${formatNum(rollup.topSecondary.monthly_secondary_cumulative ?? 0, 1)} cumulative SIS pts) and ${rollup.secondSecondary.entity} (${formatNum(rollup.secondSecondary.monthly_secondary_cumulative ?? 0, 1)} SIS pts), compared against ${rollup.lowestSecondary.entity} (${formatNum(rollup.lowestSecondary.monthly_secondary_cumulative ?? 0, 1)} cumulative SIS pts).`;
      const p3 =
        `Trailing administrations on the ${rollup.monthLabel} cumulative PSI ledger include ${trailMonthlyText}, framing the gap ahead of Monday's new session.`;
      const p4 =
        buildRegionalMeanSentence(regionalSourceRows, {
          primaryKeys: [primaryKey, "psi", "psi_score", "score", "primary_score"],
          secondaryKeys: [secondaryKey, "sis", "sis_score", "secondary_score"],
          primaryUnit: primaryKey,
          secondaryUnit: secondaryKey,
          entityLabel: "jurisdictions"
        }) +
        ` Complete month-to-date cumulative tables are available on <a href="${GOVERNANCE_SUBDOMAIN_URL}/">Diploman Governance Score</a>.`;

      return {
        state: featuredState,
        executive: govExecutiveName,
        title,
        summary,
        leadNarrative,
        storyBody: [p1, p2, p3, p4],
        labels: [...new Set(["News Report", "Diploman Times", verticalTag, "Monthly Cumulative Toppers", rollup.monthLabel, featuredState])],
        featuredImage: {
          src: govImageSrc,
          alt: govAlt,
          aria_label: govAriaLabel,
          target_url: DIPLOMAN_TIMES_URL
        }
      };
    }
  }

  // MONDAY-FRIDAY DAILY GOVERNANCE BRIEF
  const topEntity = metrics.top_primary_entity || "Lagos";
  const topScore = Number(metrics.top_primary_score ?? 0);
  const maxPos = formatDelta(metrics.maxPositiveDelta);
  const maxNeg = formatDelta(metrics.maxNegativeDelta);

  const leaders = metrics.leaders || {};
  const primaryTop3 = Array.isArray(leaders.primary_top3) ? leaders.primary_top3 : [];
  const secondaryTop = Array.isArray(leaders.secondary_top3) ? leaders.secondary_top3 : [];

  const trailing = jurisdictions.slice(-3).reverse();

  const sortedByPosDelta = jurisdictions
    .slice()
    .sort((a, b) => Number(b[`${primaryKey}_delta`] ?? 0) - Number(a[`${primaryKey}_delta`] ?? 0));
  const sortedByNegDelta = jurisdictions
    .slice()
    .sort((a, b) => Number(a[`${primaryKey}_delta`] ?? 0) - Number(b[`${primaryKey}_delta`] ?? 0));
  const sortedBySecondary = jurisdictions
    .slice()
    .sort((a, b) => Number(b[secondaryKey] ?? 0) - Number(a[secondaryKey] ?? 0));
  const sortedByLowestSecondary = jurisdictions
    .slice()
    .sort((a, b) => Number(a[secondaryKey] ?? 0) - Number(b[secondaryKey] ?? 0));

  const getSecondaryVal = (item) =>
    Number(item && (item[secondaryKey] ?? item.score) != null ? (item[secondaryKey] ?? item.score) : 0);

  const pickDistinct = (candidates, excludedNames = [], opts = {}) => {
    const blocked = new Set(
      (Array.isArray(excludedNames) ? excludedNames : [excludedNames]).filter(Boolean)
    );
    const minDiff = Number(opts.minSecondaryDiff || 0);
    const refVal = opts.referenceSecondaryVal;

    if (minDiff > 0 && Number.isFinite(Number(refVal))) {
      const diverging = candidates.find((c) => {
        if (!c || !c.entity || blocked.has(c.entity)) return false;
        return Math.abs(getSecondaryVal(c) - Number(refVal)) >= minDiff;
      });
      if (diverging) return diverging;
    }

    return candidates.find((c) => c && c.entity && !blocked.has(c.entity)) || null;
  };

  const runnerUp =
    primaryTop3[1] ||
    pickDistinct(sortedByPosDelta, [topEntity]) || {
      entity: "Abuja",
      score: topScore,
      delta: 0
    };
  const thirdPlace =
    primaryTop3[2] ||
    pickDistinct(sortedByPosDelta, [topEntity, runnerUp.entity]) ||
    runnerUp;
  const leadMover = sortedByPosDelta[0] || {
    entity: topEntity,
    [primaryKey]: topScore,
    [`${primaryKey}_delta`]: Number(metrics.maxPositiveDelta ?? 0)
  };
  const secondMover = pickDistinct(sortedByPosDelta, [leadMover.entity]) || runnerUp;
  const dropper = sortedByNegDelta[0] || {
    entity: trailing[0] ? trailing[0].entity : topEntity,
    [primaryKey]: topScore,
    [`${primaryKey}_delta`]: Number(metrics.maxNegativeDelta ?? 0)
  };
  const flatStates = jurisdictions.filter((j) => Math.abs(Number(j[`${primaryKey}_delta`] ?? 0)) < 0.05);

  const secWatchLeader = secondaryTop[0] || sortedBySecondary[0] || {
    entity: topEntity,
    score: 0,
    [secondaryKey]: 0,
    delta: 0
  };

  const secLeaderVal = getSecondaryVal(secWatchLeader);
  const lowSecEntity =
    pickDistinct(sortedByLowestSecondary, [secWatchLeader.entity], {
      referenceSecondaryVal: secLeaderVal,
      minSecondaryDiff: 0.5
    }) ||
    pickDistinct(sortedByLowestSecondary, [secWatchLeader.entity]) || {
      entity: topEntity,
      [secondaryKey]: 0,
      [primaryKey]: topScore
    };

  const tailOne = trailing[0] || { entity: "Yobe", [primaryKey]: 0, [`${primaryKey}_delta`]: 0 };
  const tailTwo = trailing.find((r) => r && r.entity && r.entity !== tailOne.entity) || tailOne;
  const tailThree =
    trailing.find(
      (r) => r && r.entity && r.entity !== tailOne.entity && r.entity !== tailTwo.entity
    ) || tailTwo;

  const zoneStats = {};
  for (const r of jurisdictions) {
    const z = resolveZone(r);
    if (!zoneStats[z]) zoneStats[z] = { zone: z, sum: 0, count: 0, leader: r };
    zoneStats[z].sum += Number(r[primaryKey] ?? 0);
    zoneStats[z].count += 1;
    if (Number(r[primaryKey] ?? 0) > Number(zoneStats[z].leader[primaryKey] ?? -999)) {
      zoneStats[z].leader = r;
    }
  }
  const topZoneObj = Object.values(zoneStats).sort(
    (a, b) => b.sum / Math.max(1, b.count) - a.sum / Math.max(1, a.count)
  )[0] || { zone: "SW", sum: topScore, count: 1, leader: { entity: topEntity } };

  const moverDelta = formatDelta(leadMover[`${primaryKey}_delta`]);
  const moverScore = leadMover[primaryKey] ?? topScore;
  const dropDelta = formatDelta(dropper[`${primaryKey}_delta`]);
  const dropScore = dropper[primaryKey] ?? topScore;
  const secScore = secWatchLeader.score ?? secWatchLeader[secondaryKey] ?? 0;
  const lowSecScore = lowSecEntity[secondaryKey] ?? lowSecEntity.score ?? 0;

  const topScoreFmt = formatNum(topScore, 1);
  const runnerUpScoreFmt = formatNum(runnerUp.score ?? topScore, 1);
  const thirdPlaceScoreFmt = formatNum(thirdPlace.score ?? topScore, 1);
  const moverScoreFmt = formatNum(moverScore, 1);
  const dropScoreFmt = formatNum(dropScore, 1);
  const secScoreFmt = formatNum(secScore, 1);
  const lowSecScoreFmt = formatNum(lowSecScore, 1);
  const tailOneScoreFmt = formatNum(tailOne[primaryKey] ?? 0, 1);
  const tailTwoScoreFmt = formatNum(tailTwo[primaryKey] ?? 0, 1);
  const tailThreeScoreFmt = formatNum(tailThree[primaryKey] ?? 0, 1);

  const top3Margin = formatNum(Math.max(0, topScore - Number(thirdPlace.score ?? topScore)), 1);
  const runnerUpMargin = formatNum(Math.max(0, topScore - Number(runnerUp.score ?? topScore)), 1);

  const featuredState = ["01", "12", "17", "19", "25"].includes(angleId)
    ? leadMover.entity
    : ["02"].includes(angleId)
    ? dropper.entity
    : ["03", "06", "08", "18", "20"].includes(angleId)
    ? secWatchLeader.entity
    : ["07", "09"].includes(angleId)
    ? lowSecEntity.entity
    : ["04", "15"].includes(angleId)
    ? runnerUp.entity
    : ["05"].includes(angleId)
    ? thirdPlace.entity
    : ["11"].includes(angleId)
    ? (topZoneObj.leader && topZoneObj.leader.entity) || topEntity
    : ["14"].includes(angleId)
    ? tailOne.entity
    : topEntity;

  const govEntry = lookupGovernor(registry, featuredState) || lookupGovernor(registry, topEntity);
  const govImageSrc = (govEntry && govEntry.src) || GOVERNANCE_FALLBACK_BANNER;
  const govAlt =
    (govEntry && govEntry.alt) || `${featuredState} ${verticalTag} Telemetry`;
  const govAriaLabel =
    (govEntry && govEntry.aria_label) || `${featuredState} Governance Policy Intelligence`;
  const govExecutiveName = formatExecTitle(featuredState);

  let title;
  let summary;
  let leadNarrative;

  switch (angleId) {
    case "01": {
      title = `${leadMover.entity} Posts ${moverDelta} Policy Surge to ${moverScoreFmt} PSI as ${topEntity} Holds Overall Lead`;
      summary = `${leadMover.entity} posted the sharpest PSI gain (${moverDelta}) while ${topEntity} held first place at ${topScoreFmt} PSI.`;
      leadNarrative = `${leadMover.entity} logged the sharpest single-day PSI surge at ${moverDelta} to reach ${moverScoreFmt} PSI on ${dateStr}, while ${topEntity} maintained the overall ${metricLabel} lead at ${topScoreFmt} PSI. Daily movements across the 37 jurisdictions spanned ${maxNeg} to ${maxPos}.`;
      break;
    }
    case "02": {
      title = `${dropper.entity} Slips ${dropDelta} to ${dropScoreFmt} PSI Below Policy Baseline`;
      summary = `${dropper.entity} recorded a ${dropDelta} PSI pullback while ${topEntity} retained first place on ${topScoreFmt} PSI.`;
      leadNarrative = `${dropper.entity} recorded the steepest PSI contraction at ${dropDelta} to sit at ${dropScoreFmt} PSI on ${dateStr}, contrasting with frontrunner ${topEntity} at ${topScoreFmt} PSI. Federation-wide daily shifts ranged between ${maxNeg} and ${maxPos}.`;
      break;
    }
    case "03": {
      const f1 = flatStates[0] ? flatStates[0].entity : tailOne.entity;
      const f2 = flatStates.find((s) => s && s.entity && s.entity !== f1)?.entity || tailTwo.entity;
      const f3 =
        flatStates.find((s) => s && s.entity && s.entity !== f1 && s.entity !== f2)?.entity ||
        tailThree.entity;
      title = `Policy Output Holds Flat at +0.0 Across ${f1}, ${f2}, and ${f3}`;
      summary = `Zero-delta persistence marked key states on ${dateStr} even as ${leadMover.entity} moved ${moverDelta} PSI.`;
      leadNarrative = `Policy readings held unchanged at +0.0 PSI across ${f1}, ${f2}, and ${f3} on ${dateStr}, contrasting with active upward movement in ${leadMover.entity} (${moverDelta} PSI) behind leader ${topEntity} (${topScoreFmt} PSI).`;
      break;
    }
    case "04": {
      title = `${runnerUp.entity} Moderates to ${runnerUpScoreFmt} PSI Behind Pace-Setter ${topEntity} (${topScoreFmt} PSI)`;
      summary = `${runnerUp.entity} holds second place at ${runnerUpScoreFmt} PSI behind ${topEntity} (${topScoreFmt} PSI).`;
      leadNarrative = `${runnerUp.entity} settled at ${runnerUpScoreFmt} PSI in second place across the 37 jurisdictions on ${dateStr}, trailing leader ${topEntity} (${topScoreFmt} PSI) as federation-wide daily deltas ranged from ${maxNeg} to ${maxPos}.`;
      break;
    }
    case "05": {
      title = `Incremental Gains Lift ${thirdPlace.entity} to ${thirdPlaceScoreFmt} PSI in Subnational Top Three`;
      summary = `${thirdPlace.entity} anchors the PSI podium at ${thirdPlaceScoreFmt} alongside ${topEntity} and ${runnerUp.entity}.`;
      leadNarrative = `Sustained session-over-session consistency keeps ${thirdPlace.entity} inside the national ${metricLabel} top three at ${thirdPlaceScoreFmt} PSI on ${dateStr}, behind ${topEntity} (${topScoreFmt} PSI) and ${runnerUp.entity} (${runnerUpScoreFmt} PSI).`;
      break;
    }
    case "06": {
      const elevatedSec = Number(secScore) >= 4.0;
      title = elevatedSec
        ? `${topEntity} Pairs ${topScoreFmt} PSI Lead With Elevated ${secScoreFmt} SIS Friction in ${secWatchLeader.entity}`
        : `${topEntity} Leads on ${topScoreFmt} PSI While ${secWatchLeader.entity} Tops SIS Board at ${secScoreFmt}`;
      summary = `${topEntity} leads PSI (${topScoreFmt}) while ${secWatchLeader.entity} tops SIS readings (${secScoreFmt}).`;
      leadNarrative = `Divergence between primary execution and secondary pressure defines the 37-jurisdiction board on ${dateStr}: ${topEntity} leads ${metricLabel} at ${topScoreFmt} PSI, while ${secWatchLeader.entity} registers the highest ${secLabel} reading at ${secScoreFmt} SIS.`;
      break;
    }
    case "07": {
      const peerNote =
        topEntity && topEntity !== lowSecEntity.entity
          ? ` behind PSI leader ${topEntity} (${topScoreFmt} PSI)`
          : "";
      const entityPsiFmt =
        lowSecEntity.PSI != null ? formatNum(lowSecEntity.PSI, 1) : topScoreFmt;
      title = `Low ${lowSecScoreFmt} SIS Reading Contrasts With PSI Profile in ${lowSecEntity.entity}`;
      summary = `${lowSecEntity.entity} records a ${lowSecScoreFmt} SIS reading alongside ${entityPsiFmt} PSI.`;
      leadNarrative = `A ${lowSecScoreFmt} SIS reading in ${lowSecEntity.entity} contrasts with its primary PSI standing (${entityPsiFmt} PSI) on ${dateStr}, illustrating how ${secLabel} values vary across jurisdictions${peerNote}.`;
      break;
    }
    case "08": {
      title = `Executive Policy Output Lifts ${leadMover.entity} (${moverDelta} PSI) Against ${secWatchLeader.entity} SIS Watch`;
      summary = `${leadMover.entity} gained ${moverDelta} PSI while ${secWatchLeader.entity} led SIS watch readings (${secScoreFmt}).`;
      leadNarrative = `Primary ${metricLabel} gains in ${leadMover.entity} (${moverDelta} to ${moverScoreFmt} PSI) run alongside ${secLabel} readings in ${secWatchLeader.entity} (${secScoreFmt} SIS) on ${dateStr}, highlighting uneven movement across primary and secondary indicators.`;
      break;
    }
    case "09": {
      title = `Stability Profile Places ${lowSecEntity.entity} at ${lowSecScoreFmt} SIS Across Federation`;
      summary = `${lowSecEntity.entity} records ${lowSecScoreFmt} SIS while ${topEntity} leads PSI (${topScoreFmt}).`;
      leadNarrative = `${lowSecEntity.entity} registers ${lowSecScoreFmt} SIS on ${dateStr}, while ${topEntity} paces the primary ${metricLabel} table at ${topScoreFmt} PSI.`;
      break;
    }
    case "10": {
      title = `${topEntity} Commands Top Tier on Policy Output (${topScoreFmt} PSI) Across 37 Jurisdictions`;
      summary = `${topEntity} holds the federation-wide PSI lead at ${topScoreFmt} ahead of ${runnerUp.entity} (${runnerUpScoreFmt}).`;
      leadNarrative = `${topEntity} commands the top tier across the 37 jurisdictions at ${topScoreFmt} PSI on ${dateStr}, outpacing runner-up ${runnerUp.entity} (${runnerUpScoreFmt} PSI) and third-placed ${thirdPlace.entity} (${thirdPlaceScoreFmt} PSI).`;
      break;
    }
    case "11": {
      title = `${topZoneObj.zone} States Drive Subnational Policy Gains Behind ${topZoneObj.leader.entity}`;
      summary = `${topZoneObj.zone} leads geopolitical zone averages while ${topEntity} holds first place at ${topScoreFmt} PSI.`;
      leadNarrative = `Geopolitical zone aggregation on ${dateStr} puts ${topZoneObj.zone} at the forefront of subnational ${metricLabel} telemetry, anchored by ${topZoneObj.leader.entity} alongside national frontrunner ${topEntity} (${topScoreFmt} PSI).`;
      break;
    }
    case "12": {
      title = `Subnational Momentum Lifts ${leadMover.entity} (${moverDelta}) and ${secondMover.entity} Policy Scores`;
      summary = `${leadMover.entity} (${moverDelta}) and ${secondMover.entity} led upward PSI movement on ${dateStr}.`;
      leadNarrative = `Coordinated upward movement across tracked jurisdictions lifted ${leadMover.entity} (${moverDelta} to ${moverScoreFmt} PSI) and ${secondMover.entity} on ${dateStr}, reinforcing the upper tier behind ${topEntity} (${topScoreFmt} PSI).`;
      break;
    }
    case "13": {
      title = `Top-Three Policy Margin Narrows to ${top3Margin} Points Behind ${topEntity} at ${topScoreFmt} PSI`;
      summary = `Only ${top3Margin} PSI points separate ${topEntity}, ${runnerUp.entity}, and ${thirdPlace.entity} at the summit.`;
      leadNarrative = `A ${top3Margin}-point spread separates the top three jurisdictions on the ${metricLabel} board as of ${dateStr}, with ${topEntity} (${topScoreFmt} PSI) narrowly ahead of ${runnerUp.entity} (${runnerUpScoreFmt} PSI) and ${thirdPlace.entity} (${thirdPlaceScoreFmt} PSI).`;
      break;
    }
    case "14": {
      title = `${tailOne.entity}, ${tailTwo.entity}, and ${tailThree.entity} Trail Subnational Policy Median on PSI Board`;
      summary = `${tailOne.entity} (${tailOneScoreFmt} PSI) leads the trailing tier while ${topEntity} holds ${topScoreFmt} PSI.`;
      leadNarrative = `Trailing jurisdictions ${tailOne.entity} (${tailOneScoreFmt} PSI), ${tailTwo.entity} (${tailTwoScoreFmt} PSI), and ${tailThree.entity} (${tailThreeScoreFmt} PSI) sit at the foot of the 37-jurisdiction board on ${dateStr}, contrasting with leader ${topEntity} at ${topScoreFmt} PSI.`;
      break;
    }
    case "15": {
      title = `${runnerUp.entity} Consolidates Subnational Top Tier at ${runnerUpScoreFmt} PSI Behind ${topEntity}`;
      summary = `${runnerUp.entity} holds second place at ${runnerUpScoreFmt} PSI behind ${topEntity} (${topScoreFmt} PSI).`;
      leadNarrative = `Sustained performance keeps ${runnerUp.entity} firmly inside the top tier at ${runnerUpScoreFmt} PSI on ${dateStr}, trailing frontrunner ${topEntity} (${topScoreFmt} PSI) by ${runnerUpMargin} points.`;
      break;
    }
    case "16": {
      title = `${topEntity} Anchors Subnational Capital & Policy Execution at ${topScoreFmt} PSI`;
      summary = `${topEntity} maintains its PSI lead at ${topScoreFmt} while ${leadMover.entity} gains ${moverDelta}.`;
      leadNarrative = `Resource and operational execution keep ${topEntity} at the summit of the ${metricLabel} standings on ${topScoreFmt} PSI as of ${dateStr}, while ${leadMover.entity} posts the day's strongest upward gain at ${moverDelta} PSI.`;
      break;
    }
    case "17": {
      title = `Executive Policy Shift Moves ${leadMover.entity} by ${moverDelta} to ${moverScoreFmt} PSI`;
      summary = `${leadMover.entity} shifted ${moverDelta} PSI to ${moverScoreFmt} as ${topEntity} held ${topScoreFmt} PSI.`;
      leadNarrative = `Tactical and administrative adjustments coincided with a ${moverDelta} PSI shift in ${leadMover.entity} (now ${moverScoreFmt} PSI) on ${dateStr}, while ${topEntity} retained first place nationwide at ${topScoreFmt} PSI.`;
      break;
    }
    case "18": {
      title = `Governance Compliance & Audit Benchmarks Keep ${topEntity} Ahead at ${topScoreFmt} PSI`;
      summary = `${topEntity} (${topScoreFmt} PSI) and ${secWatchLeader.entity} (${secScoreFmt} SIS) anchor compliance telemetry on ${dateStr}.`;
      leadNarrative = `Institutional accountability and throughput benchmarks across the 37 jurisdictions on ${dateStr} place ${topEntity} first on ${topScoreFmt} PSI, while ${secWatchLeader.entity} registers ${secScoreFmt} SIS on the secondary watch index.`;
      break;
    }
    case "19": {
      title = `Execution Milestones Lift ${leadMover.entity} by ${moverDelta} to ${moverScoreFmt} PSI`;
      summary = `${leadMover.entity} gained ${moverDelta} PSI on concrete execution milestones behind leader ${topEntity} (${topScoreFmt}).`;
      leadNarrative = `Concrete field and administrative execution lifted ${leadMover.entity} by ${moverDelta} to ${moverScoreFmt} PSI on ${dateStr}, while ${topEntity} remained atop the federation table at ${topScoreFmt} PSI.`;
      break;
    }
    case "20": {
      title = `Secondary Readings Place ${secWatchLeader.entity} at ${secScoreFmt} SIS as ${topEntity} Leads PSI`;
      summary = `${secWatchLeader.entity} leads SIS readings (${secScoreFmt}) while ${topEntity} tops PSI (${topScoreFmt}).`;
      leadNarrative = `Secondary watch readings place ${secWatchLeader.entity} at the top of the ${secLabel} list at ${secScoreFmt} SIS on ${dateStr}, while ${topEntity} maintains the overall ${metricLabel} lead at ${topScoreFmt} PSI.`;
      break;
    }
    case "21": {
      title = `${topEntity} Rolling Policy Trajectory Holds ${topScoreFmt} PSI Ahead of Weekly Rollover`;
      summary = `${topEntity} sustains its rolling PSI lead at ${topScoreFmt} ahead of ${runnerUp.entity} (${runnerUpScoreFmt}).`;
      leadNarrative = `Progressive rolling telemetry across the 37 jurisdictions on ${dateStr} keeps ${topEntity} ahead at ${topScoreFmt} PSI, maintaining momentum over ${runnerUp.entity} (${runnerUpScoreFmt} PSI).`;
      break;
    }
    case "22": {
      title = `Midweek Policy Filings Reshape Subnational Rankings Ahead of Friday Rollover`;
      summary = `Midweek PSI shifts span ${maxNeg} to ${maxPos} behind leader ${topEntity} (${topScoreFmt} PSI).`;
      leadNarrative = `Midweek telemetry across all 37 jurisdictions on ${dateStr} records PSI deltas ranging from ${maxNeg} to ${maxPos}, with ${leadMover.entity} (${moverDelta}) posting the sharpest gain behind ${topEntity} (${topScoreFmt} PSI).`;
      break;
    }
    case "23": {
      title = `Weekly Governance Rollover: ${topEntity} Closes Window at ${topScoreFmt} PSI Across 37 Jurisdictions`;
      summary = `Friday weekly rollover confirms ${topEntity} at ${topScoreFmt} PSI across the 37 jurisdictions.`;
      leadNarrative = `Closing the Friday weekly rollover window on ${dateStr}, ${topEntity} finishes atop the 37-jurisdiction ${metricLabel} standings at ${topScoreFmt} PSI, while ${lowSecEntity.entity} registers ${lowSecScoreFmt} SIS.`;
      break;
    }
    case "24": {
      title = `${topEntity} Extends Subnational Policy Lead at ${topScoreFmt} PSI Over ${runnerUp.entity}`;
      summary = `${topEntity} defends first place on ${topScoreFmt} PSI ahead of ${runnerUp.entity} (${runnerUpScoreFmt} PSI).`;
      leadNarrative = `${topEntity} extends its hold on first place across the 37 jurisdictions at ${topScoreFmt} PSI on ${dateStr}, keeping runner-up ${runnerUp.entity} (${runnerUpScoreFmt} PSI) and ${thirdPlace.entity} (${thirdPlaceScoreFmt} PSI) behind.`;
      break;
    }
    case "25":
    default: {
      title = `Cumulative Subnational Telemetry: ${leadMover.entity} Leads ${moverDelta} PSI Gains Behind ${topEntity}`;
      summary = `${leadMover.entity} leads ${moverDelta} PSI gains while ${topEntity} holds ${topScoreFmt} PSI.`;
      leadNarrative = `Cumulative subnational telemetry across the 37 jurisdictions as of ${dateStr} highlights ${leadMover.entity} (${moverDelta} PSI) for net upward movement while ${topEntity} anchors the overall ${metricLabel} table at ${topScoreFmt} PSI.`;
      break;
    }
  }

  const top3Text = primaryTop3.length
    ? formatList(
        primaryTop3,
        (r, idx) => `${idx + 1}. ${r.entity} (${formatNum(r.score, 1)} PSI, ${formatDelta(r.delta)})`
      )
    : `${topEntity} (${topScoreFmt} PSI)`;

  const p1 =
    `Leading ${metricLabel} positions across the 37 jurisdictions on ${dateStr} stand at ${top3Text}. ` +
    (runnerUp && runnerUp.entity !== topEntity
      ? `${topEntity} holds a ${runnerUpMargin}-point margin over ${runnerUp.entity} in the primary ranking.`
      : `Daily PSI readings reflect comparative performance across state administrations.`);

  const secText = secondaryTop.length
    ? formatList(
        secondaryTop,
        (r) => `${r.entity} (${formatNum(r.score ?? r[secondaryKey] ?? 0, 1)} SIS, ${formatDelta(r.delta)})`
      )
    : "";

  const p2 = secText
    ? `On the ${secLabel} side, notable readings include ${secText}, ` +
      `highlighting jurisdictions where secondary risk or instability indicators behave differently from top PSI totals.`
    : `Secondary SIS readings across the 37 jurisdictions continue to be tracked alongside PSI movement.`;

  const trailingText = trailing.length
    ? formatList(
        trailing,
        (r) => `${r.entity} (${formatNum(r[primaryKey], 1)} PSI, ${formatDelta(r[`${primaryKey}_delta`])})`
      )
    : "";

  const p3 = trailingText
    ? `Lower-ranked jurisdictions on the PSI board include ${trailingText}, ` +
      `illustrating the spread between frontrunners and trailing states as of ${dateStr}.`
    : `Rankings across all 37 jurisdictions remain updated for ${dateStr}.`;

  const p4 =
    buildRegionalMeanSentence(jurisdictions, {
      primaryKeys: [primaryKey, "psi", "psi_score", "score", "primary_score"],
      secondaryKeys: [secondaryKey, "sis", "sis_score", "secondary_score"],
      primaryUnit: primaryKey,
      secondaryUnit: secondaryKey,
      entityLabel: "jurisdictions"
    }) +
    ` Full 37-jurisdiction executive scores and daily policy trackers are maintained on <a href="${GOVERNANCE_SUBDOMAIN_URL}/">Diploman Governance Score</a>.`;

  return {
    state: featuredState,
    executive: govExecutiveName,
    title,
    summary,
    leadNarrative,
    storyBody: [p1, p2, p3, p4],
    labels: [...new Set([
      "News Report",
      "Diploman Times",
      verticalTag,
      featuredState,
      `Angle ${angleId}`
    ])],
    featuredImage: {
      src: govImageSrc,
      alt: govAlt,
      aria_label: govAriaLabel,
      target_url: DIPLOMAN_TIMES_URL
    }
  };
}

function buildPolicingDraft(selection, metrics, effectiveDataDate, runDateStr = "") {
  const primaryKey = "SPS";
  const secondaryKey = "JTI";
  const metricLabel = "Security Performance Score";
  const secLabel = "Jurisdiction Threat Index";
  const verticalTag = "Policing Intel";

  const dateStr = effectiveDataDate;
  const checkDate = runDateStr || effectiveDataDate;
  const angleId = String(selection.selected_angle_id || "01").padStart(2, "0");
  const jurisdictions = Array.isArray(metrics.jurisdictions) ? metrics.jurisdictions : [];
  const rollup = getWeekendRollupBlock(selection, metrics, primaryKey, secondaryKey, checkDate);

  // SATURDAY WEEKLY & SUNDAY MONTHLY CHART-TOPPERS DISPATCHES
  if (rollup.isWeekendSummary) {
    const r1 = rollup.top3[0] || rollup.rows[0] || { entity: "Lagos", weekly_primary_avg: 0, monthly_primary_cumulative: 0, monthly_primary_avg: 0, latest_primary: 0, weekly_primary_net_delta: 0, monthly_primary_net_delta: 0 };
    const r2 = rollup.top3[1] || rollup.rows[1] || r1;
    const r3 = rollup.top3[2] || rollup.rows[2] || r2;

    const isWeekly = rollup.summaryKind === "weekly";
    const featuredState =
      angleId === "27" || angleId === "30"
        ? (rollup.topSecondary && rollup.topSecondary.entity) || r1.entity
        : angleId === "28"
          ? (rollup.topClimber && rollup.topClimber.entity) || r1.entity
          : r1.entity;

    const regionalSourceRows =
      jurisdictions.length > 0
        ? jurisdictions
        : rollup.rows.map((row) => ({
            entity: row.entity,
            zone: row.zone,
            SPS: isWeekly ? row.weekly_primary_avg : row.monthly_primary_avg,
            JTI: isWeekly ? row.weekly_secondary_avg : row.monthly_secondary_avg
          }));

    let title;
    let summary;
    let leadNarrative;

    if (isWeekly) {
      const w1Avg = formatNum(r1.weekly_primary_avg ?? 0, 2);
      const w2Avg = formatNum(r2.weekly_primary_avg ?? 0, 2);
      const w3Avg = formatNum(r3.weekly_primary_avg ?? 0, 2);
      const climber = rollup.topClimber || r1;
      const climberDelta = formatDelta(climber.weekly_primary_net_delta ?? 0);

      if (angleId === "27") {
        title = `Weekly Policing Chart-Toppers (${rollup.isoWeek}): ${rollup.topSecondary.entity} (${formatNum(rollup.topSecondary.weekly_secondary_avg ?? 0, 2)} Avg JTI) & Threat Spread`;
        summary = `Weekly ${rollup.isoWeek} review contrasts ${rollup.topSecondary.entity} (${formatNum(rollup.topSecondary.weekly_secondary_avg ?? 0, 2)} avg JTI) with SPS chart-topper ${r1.entity} (${w1Avg} avg SPS).`;
        leadNarrative = `Reviewing the ${rollup.daysTracked}-session week (${rollup.startDate} to ${rollup.endDate}, ${rollup.isoWeek}), ${rollup.topSecondary.entity} logged the highest weekly ${secLabel} average at ${formatNum(rollup.topSecondary.weekly_secondary_avg ?? 0, 2)} JTI, contrasting with lowest weekly threat pressure in ${rollup.lowestSecondary.entity} (${formatNum(rollup.lowestSecondary.weekly_secondary_avg ?? 0, 2)} avg JTI) while ${r1.entity} led the weekly ${metricLabel} chart at ${w1Avg} SPS.`;
      } else if (angleId === "28") {
        title = `Weekly Policing Chart-Toppers (${rollup.isoWeek}): ${climber.entity} (${climberDelta} Net) & ${r1.entity} (${w1Avg} Avg SPS) Lead`;
        summary = `${r1.entity} (${w1Avg} avg SPS) tops the ${rollup.isoWeek} Policing Intel chart while ${climber.entity} posts the sharpest weekly gain (${climberDelta}).`;
        leadNarrative = `Weekly command performance across ${rollup.isoWeek} (ending ${rollup.endDate}) puts ${r1.entity} at the summit on a ${w1Avg} SPS weekly average, while ${climber.entity} delivered the week's strongest net upward climb at ${climberDelta} SPS across all 37 commands.`;
      } else {
        title = `Weekly Policing Chart-Toppers (${rollup.isoWeek}): ${r1.entity} (${w1Avg} Avg SPS) Ahead of ${r2.entity} & ${r3.entity}`;
        summary = `${r1.entity} (${w1Avg} avg SPS), ${r2.entity} (${w2Avg}), and ${r3.entity} (${w3Avg}) headline the ${rollup.isoWeek} Policing Intel chart-toppers.`;
        leadNarrative = `Closing the ${rollup.daysTracked}-session week (${rollup.startDate} to ${rollup.endDate}, ${rollup.isoWeek}), ${r1.entity} tops the 37-jurisdiction Policing Intel weekly chart with a ${w1Avg} SPS average, ahead of ${r2.entity} (${w2Avg} SPS) and ${r3.entity} (${w3Avg} SPS).`;
      }

      const top3WeeklyText = formatList(
        rollup.top3,
        (row, idx) =>
          `${idx + 1}. ${row.entity} (${formatNum(row.weekly_primary_avg, 2)} weekly avg SPS, ${formatDelta(row.weekly_primary_net_delta)} net, ${formatNum(row.latest_primary, 1)} Fri close)`
      );
      const trailWeeklyText = formatList(
        rollup.trailing3,
        (row) => `${row.entity} (${formatNum(row.weekly_primary_avg, 2)} avg SPS, ${formatDelta(row.weekly_primary_net_delta)})`
      );

      const p1 =
        `Across the ${rollup.isoWeek} weekly leaderboard, the top three chart-toppers stand at ${top3WeeklyText}. ` +
        `${climber.entity} recorded the sharpest weekly net SPS gain at ${climberDelta} across the ${rollup.daysTracked} active sessions.`;
      const p2 =
        `On the weekly ${secLabel} watch, upper averages were logged in ${rollup.topSecondary.entity} (${formatNum(rollup.topSecondary.weekly_secondary_avg ?? 0, 2)} avg JTI) and ${rollup.secondSecondary.entity} (${formatNum(rollup.secondSecondary.weekly_secondary_avg ?? 0, 2)} avg JTI), while ${rollup.lowestSecondary.entity} held the lowest weekly average at ${formatNum(rollup.lowestSecondary.weekly_secondary_avg ?? 0, 2)} JTI.`;
      const p3 =
        `Lower-ranked commands across the ${rollup.isoWeek} weekly average table include ${trailWeeklyText}, illustrating the spread between top-performing commands and trailing jurisdictions.`;
      const p4 = buildRegionalMeanSentence(regionalSourceRows, {
        primaryKeys: [primaryKey, "sps", "sps_score", "score", "primary_score"],
        secondaryKeys: [secondaryKey, "jti", "jti_score", "secondary_score"],
        primaryUnit: primaryKey,
        secondaryUnit: secondaryKey,
        entityLabel: "jurisdictions"
      });

      return {
        state: featuredState,
        title,
        summary,
        leadNarrative,
        storyBody: [p1, p2, p3, p4],
        labels: [...new Set(["News Report", "Diploman Times", verticalTag, "Weekly Chart Toppers", rollup.isoWeek, featuredState])],
        featuredImage: {
          src: "",
          alt: `${featuredState} Weekly Policing Chart Topper`,
          target_url: DIPLOMAN_TIMES_URL
        }
      };
    } else {
      // SUNDAY MONTHLY CUMULATIVE CHART-TOPPERS
      const m1Cum = formatNum(r1.monthly_primary_cumulative ?? 0, 1);
      const m1Avg = formatNum(r1.monthly_primary_avg ?? 0, 2);
      const m2Cum = formatNum(r2.monthly_primary_cumulative ?? 0, 1);
      const m3Cum = formatNum(r3.monthly_primary_cumulative ?? 0, 1);
      const climber = rollup.topClimber || r1;
      const climberDelta = formatDelta(climber.monthly_primary_net_delta ?? 0);

      if (angleId === "30") {
        title = `${rollup.monthLabel} Policing Cumulative Toppers: ${rollup.topSecondary.entity} (${formatNum(rollup.topSecondary.monthly_secondary_cumulative ?? 0, 1)} JTI Pts) & Threat Audit`;
        summary = `${rollup.monthLabel} MTD cumulative audit contrasts ${rollup.topSecondary.entity} (${formatNum(rollup.topSecondary.monthly_secondary_cumulative ?? 0, 1)} JTI pts) against SPS leader ${r1.entity} (${m1Cum} SPS pts).`;
        leadNarrative = `Auditing month-to-date cumulative policing telemetry across ${rollup.daysTracked} active sessions in ${rollup.monthLabel} (${rollup.startDate} through ${rollup.endDate}), ${rollup.topSecondary.entity} leads cumulative ${secLabel} totals at ${formatNum(rollup.topSecondary.monthly_secondary_cumulative ?? 0, 1)} JTI points, while ${r1.entity} commands the cumulative ${metricLabel} table with ${m1Cum} SPS points.`;
      } else if (angleId === "31") {
        title = `${rollup.monthLabel} Policing Cumulative Toppers: ${r1.entity} (${m1Cum} SPS Pts) & ${climber.entity} (${climberDelta} Net) Set MTD Pace`;
        summary = `Through ${rollup.daysTracked} sessions in ${rollup.monthLabel}, ${r1.entity} (${m1Cum} cumulative SPS pts) and ${climber.entity} (${climberDelta} net) pace the 37 commands.`;
        leadNarrative = `Benchmarking cumulative policing output across ${rollup.daysTracked} tracked days in ${rollup.monthLabel} through ${rollup.endDate}, ${r1.entity} holds first place with ${m1Cum} cumulative SPS points (${m1Avg} daily avg) as ${climber.entity} posts the month's sharpest net gain at ${climberDelta} SPS.`;
      } else {
        title = `${rollup.monthLabel} Policing Cumulative Toppers: ${r1.entity} (${m1Cum} SPS Pts) Leads ${r2.entity} & ${r3.entity}`;
        summary = `${r1.entity} (${m1Cum} cumulative SPS pts), ${r2.entity} (${m2Cum}), and ${r3.entity} (${m3Cum}) top the ${rollup.monthLabel} MTD Policing Intel chart.`;
        leadNarrative = `Compiling all ${rollup.daysTracked} active sessions in ${rollup.monthLabel} (${rollup.startDate} through ${rollup.endDate}), ${r1.entity} leads the 37-jurisdiction cumulative Policing Intel leaderboard with ${m1Cum} SPS points (${m1Avg} daily avg), ahead of ${r2.entity} (${m2Cum} pts) and ${r3.entity} (${m3Cum} pts).`;
      }

      const top3MonthlyText = formatList(
        rollup.top3,
        (row, idx) =>
          `${idx + 1}. ${row.entity} (${formatNum(row.monthly_primary_cumulative, 1)} cumulative SPS pts, ${formatNum(row.monthly_primary_avg, 2)} daily avg, ${formatDelta(row.monthly_primary_net_delta)} MTD net)`
      );
      const trailMonthlyText = formatList(
        rollup.trailing3,
        (row) => `${row.entity} (${formatNum(row.monthly_primary_cumulative, 1)} cumulative SPS pts, ${formatNum(row.monthly_primary_avg, 2)} daily avg)`
      );

      const p1 =
        `Across ${rollup.daysTracked} tracked sessions in ${rollup.monthLabel}, the cumulative chart-toppers stand at ${top3MonthlyText}. ` +
        `${climber.entity} holds the strongest month-to-date net climb at ${climberDelta} SPS.`;
      const p2 =
        `On the cumulative ${secLabel} ledger, highest month-to-date totals sit in ${rollup.topSecondary.entity} (${formatNum(rollup.topSecondary.monthly_secondary_cumulative ?? 0, 1)} cumulative JTI pts) and ${rollup.secondSecondary.entity} (${formatNum(rollup.secondSecondary.monthly_secondary_cumulative ?? 0, 1)} JTI pts), compared against ${rollup.lowestSecondary.entity} (${formatNum(rollup.lowestSecondary.monthly_secondary_cumulative ?? 0, 1)} cumulative JTI pts).`;
      const p3 =
        `Trailing commands on the ${rollup.monthLabel} cumulative SPS ledger include ${trailMonthlyText}, framing the gap ahead of Monday's new session.`;
      const p4 = buildRegionalMeanSentence(regionalSourceRows, {
        primaryKeys: [primaryKey, "sps", "sps_score", "score", "primary_score"],
        secondaryKeys: [secondaryKey, "jti", "jti_score", "secondary_score"],
        primaryUnit: primaryKey,
        secondaryUnit: secondaryKey,
        entityLabel: "jurisdictions"
      });

      return {
        state: featuredState,
        title,
        summary,
        leadNarrative,
        storyBody: [p1, p2, p3, p4],
        labels: [...new Set(["News Report", "Diploman Times", verticalTag, "Monthly Cumulative Toppers", rollup.monthLabel, featuredState])],
        featuredImage: {
          src: "",
          alt: `${featuredState} Monthly Cumulative Policing Chart Topper`,
          target_url: DIPLOMAN_TIMES_URL
        }
      };
    }
  }

  // MONDAY-FRIDAY DAILY POLICING BRIEF
  const topEntity = metrics.top_primary_entity || "Lagos";
  const topScore = Number(metrics.top_primary_score ?? 0);
  const maxPos = formatDelta(metrics.maxPositiveDelta);
  const maxNeg = formatDelta(metrics.maxNegativeDelta);

  const leaders = metrics.leaders || {};
  const primaryTop3 = Array.isArray(leaders.primary_top3) ? leaders.primary_top3 : [];
  const secondaryTop = Array.isArray(leaders.secondary_top_watch) ? leaders.secondary_top_watch : [];

  const trailing = jurisdictions.slice(-3).reverse();

  const sortedByPosDelta = jurisdictions
    .slice()
    .sort((a, b) => Number(b[`${primaryKey}_delta`] ?? 0) - Number(a[`${primaryKey}_delta`] ?? 0));
  const sortedByNegDelta = jurisdictions
    .slice()
    .sort((a, b) => Number(a[`${primaryKey}_delta`] ?? 0) - Number(b[`${primaryKey}_delta`] ?? 0));
  const sortedBySecondary = jurisdictions
    .slice()
    .sort((a, b) => Number(b[secondaryKey] ?? 0) - Number(a[secondaryKey] ?? 0));
  const sortedByLowestSecondary = jurisdictions
    .slice()
    .sort((a, b) => Number(a[secondaryKey] ?? 0) - Number(b[secondaryKey] ?? 0));

  const getSecondaryVal = (item) =>
    Number(item && (item[secondaryKey] ?? item.score) != null ? (item[secondaryKey] ?? item.score) : 0);

  const pickDistinctJurisdiction = (candidates, excludedNames = [], opts = {}) => {
    const blocked = new Set(
      (Array.isArray(excludedNames) ? excludedNames : [excludedNames]).filter(Boolean)
    );
    const minDiff = Number(opts.minSecondaryDiff || 0);
    const refVal = opts.referenceSecondaryVal;

    if (minDiff > 0 && Number.isFinite(Number(refVal))) {
      const diverging = candidates.find((c) => {
        if (!c || !c.entity || blocked.has(c.entity)) return false;
        return Math.abs(getSecondaryVal(c) - Number(refVal)) >= minDiff;
      });
      if (diverging) return diverging;
    }

    return candidates.find((c) => c && c.entity && !blocked.has(c.entity)) || null;
  };

  const runnerUp =
    primaryTop3[1] ||
    pickDistinctJurisdiction(sortedByPosDelta, [topEntity]) || {
      entity: "Abuja",
      score: topScore,
      delta: 0
    };
  const thirdPlace =
    primaryTop3[2] ||
    pickDistinctJurisdiction(sortedByPosDelta, [topEntity, runnerUp.entity]) ||
    runnerUp;
  const leadMover = sortedByPosDelta[0] || {
    entity: topEntity,
    [primaryKey]: topScore,
    [`${primaryKey}_delta`]: Number(metrics.maxPositiveDelta ?? 0)
  };
  const secondMover =
    pickDistinctJurisdiction(sortedByPosDelta, [leadMover.entity]) || runnerUp;
  const dropper = sortedByNegDelta[0] || {
    entity: trailing[0] ? trailing[0].entity : topEntity,
    [primaryKey]: topScore,
    [`${primaryKey}_delta`]: Number(metrics.maxNegativeDelta ?? 0)
  };

  const secWatchLeader = secondaryTop[0] || sortedBySecondary[0] || {
    entity: topEntity,
    score: 0,
    [secondaryKey]: 0,
    delta: 0
  };
  const secWatchSecond =
    secondaryTop.find((r) => r && r.entity && r.entity !== secWatchLeader.entity) ||
    pickDistinctJurisdiction(sortedBySecondary, [secWatchLeader.entity]) ||
    secWatchLeader;

  const secLeaderVal = getSecondaryVal(secWatchLeader);
  const lowSecEntity =
    pickDistinctJurisdiction(sortedByLowestSecondary, [secWatchLeader.entity], {
      referenceSecondaryVal: secLeaderVal,
      minSecondaryDiff: 0.5
    }) ||
    pickDistinctJurisdiction(sortedByLowestSecondary, [secWatchLeader.entity]) || {
      entity: topEntity,
      [secondaryKey]: 0,
      [primaryKey]: topScore
    };

  const zoneStats = {};
  for (const r of jurisdictions) {
    const z = resolveZone(r);
    if (!zoneStats[z]) zoneStats[z] = { zone: z, sum: 0, count: 0, leader: r };
    zoneStats[z].sum += Number(r[primaryKey] ?? 0);
    zoneStats[z].count += 1;
    if (Number(r[primaryKey] ?? 0) > Number(zoneStats[z].leader[primaryKey] ?? -999)) {
      zoneStats[z].leader = r;
    }
  }
  const topZoneObj = Object.values(zoneStats).sort(
    (a, b) => b.sum / Math.max(1, b.count) - a.sum / Math.max(1, a.count)
  )[0] || { zone: "SW", sum: topScore, count: 1, leader: { entity: topEntity } };

  const moverDelta = formatDelta(leadMover[`${primaryKey}_delta`]);
  const moverScore = leadMover[primaryKey] ?? topScore;
  const dropDelta = formatDelta(dropper[`${primaryKey}_delta`]);
  const dropScore = dropper[primaryKey] ?? topScore;
  const secScore = secWatchLeader.score ?? secWatchLeader[secondaryKey] ?? 0;
  const secSecondScore = secWatchSecond.score ?? secWatchSecond[secondaryKey] ?? 0;
  const lowSecScore = lowSecEntity[secondaryKey] ?? lowSecEntity.score ?? 0;

  const topScoreFmt = formatNum(topScore, 1);
  const runnerUpScoreFmt = formatNum(runnerUp.score ?? topScore, 1);
  const thirdPlaceScoreFmt = formatNum(thirdPlace.score ?? topScore, 1);
  const moverScoreFmt = formatNum(moverScore, 1);
  const dropScoreFmt = formatNum(dropScore, 1);
  const secScoreFmt = formatNum(secScore, 1);
  const secSecondScoreFmt = formatNum(secSecondScore, 1);
  const lowSecScoreFmt = formatNum(lowSecScore, 1);
  const topZoneLeaderScoreFmt = formatNum(
    topZoneObj.leader && topZoneObj.leader[primaryKey] != null ? topZoneObj.leader[primaryKey] : topScore,
    1
  );

  const top3Margin = formatNum(Math.max(0, topScore - Number(thirdPlace.score ?? topScore)), 1);
  const runnerUpMargin = formatNum(Math.max(0, topScore - Number(runnerUp.score ?? topScore)), 1);

  const featuredState = ["01", "12", "17", "19", "25"].includes(angleId)
    ? leadMover.entity
    : ["02"].includes(angleId)
    ? dropper.entity
    : ["03", "06", "08", "14", "18", "20"].includes(angleId)
    ? secWatchLeader.entity
    : ["07", "09"].includes(angleId)
    ? lowSecEntity.entity
    : ["04", "15"].includes(angleId)
    ? runnerUp.entity
    : ["05"].includes(angleId)
    ? thirdPlace.entity
    : ["11"].includes(angleId)
    ? (topZoneObj.leader && topZoneObj.leader.entity) || topEntity
    : topEntity;

  let title;
  let summary;
  let leadNarrative;

  switch (angleId) {
    case "01": {
      title = `${leadMover.entity} Command Climbs ${moverDelta} to ${moverScoreFmt} SPS as ${topEntity} Leads Federation`;
      summary = `${leadMover.entity} posted the sharpest SPS gain (${moverDelta}) while ${topEntity} held first place at ${topScoreFmt} SPS.`;
      leadNarrative = `${leadMover.entity} logged the sharpest single-day SPS surge at ${moverDelta} to reach ${moverScoreFmt} SPS on ${dateStr}, while ${topEntity} maintained the overall ${metricLabel} lead at ${topScoreFmt} SPS. Daily movements across the 37 jurisdictions spanned ${maxNeg} to ${maxPos}.`;
      break;
    }
    case "02": {
      title = `${dropper.entity} Drops ${dropDelta} to ${dropScoreFmt} SPS as Operational Tempo Tests Baseline`;
      summary = `${dropper.entity} recorded a ${dropDelta} SPS pullback while ${topEntity} retained first place on ${topScoreFmt} SPS.`;
      leadNarrative = `${dropper.entity} recorded the steepest SPS contraction at ${dropDelta} to sit at ${dropScoreFmt} SPS on ${dateStr}, contrasting with frontrunner ${topEntity} at ${topScoreFmt} SPS. Federation-wide daily shifts ranged between ${maxNeg} and ${maxPos}.`;
      break;
    }
    case "03": {
      const secPairText =
        secWatchSecond.entity && secWatchSecond.entity !== secWatchLeader.entity
          ? `${secWatchLeader.entity} (${secScoreFmt}) and ${secWatchSecond.entity} (${secSecondScoreFmt})`
          : `${secWatchLeader.entity} (${secScoreFmt})`;

      title = `Threat Baselines Hold at ${secScoreFmt} JTI in ${secWatchLeader.entity} Across Key Commands`;
      summary = `JTI watch readings center on ${secPairText} on ${dateStr} while ${leadMover.entity} moves ${moverDelta} SPS.`;
      leadNarrative = `Secondary ${secLabel} readings on ${dateStr} place ${secPairText} at the top of the watch board, while active enforcement movement lifted ${leadMover.entity} by ${moverDelta} SPS.`;
      break;
    }
    case "04": {
      title = `${runnerUp.entity} Normalizes at ${runnerUpScoreFmt} SPS Behind Frontrunner ${topEntity} (${topScoreFmt} SPS)`;
      summary = `${runnerUp.entity} holds second place at ${runnerUpScoreFmt} SPS behind ${topEntity} (${topScoreFmt} SPS).`;
      leadNarrative = `${runnerUp.entity} settled at ${runnerUpScoreFmt} SPS in second place across the 37 jurisdictions on ${dateStr}, trailing leader ${topEntity} (${topScoreFmt} SPS) as federation-wide daily deltas ranged from ${maxNeg} to ${maxPos}.`;
      break;
    }
    case "05": {
      title = `Steady Tactical Output Pushes ${thirdPlace.entity} to ${thirdPlaceScoreFmt} SPS in Top-Three Tier`;
      summary = `${thirdPlace.entity} anchors the SPS podium at ${thirdPlaceScoreFmt} alongside ${topEntity} and ${runnerUp.entity}.`;
      leadNarrative = `Sustained session-over-session consistency keeps ${thirdPlace.entity} inside the national ${metricLabel} top three at ${thirdPlaceScoreFmt} SPS on ${dateStr}, behind ${topEntity} (${topScoreFmt} SPS) and ${runnerUp.entity} (${runnerUpScoreFmt} SPS).`;
      break;
    }
    case "06": {
      title = `${secWatchLeader.entity} Registers ${secScoreFmt} JTI Watch as ${topEntity} Leads on ${topScoreFmt} SPS`;
      summary = `${topEntity} leads SPS (${topScoreFmt}) while ${secWatchLeader.entity} tops JTI readings (${secScoreFmt}).`;
      leadNarrative = `Divergence between primary execution and secondary pressure defines the 37-jurisdiction board on ${dateStr}: ${topEntity} leads ${metricLabel} at ${topScoreFmt} SPS, while ${secWatchLeader.entity} registers the highest ${secLabel} reading at ${secScoreFmt} JTI.`;
      break;
    }
    case "07": {
      const peerNote =
        topEntity && topEntity !== lowSecEntity.entity
          ? ` behind SPS leader ${topEntity} (${topScoreFmt} SPS)`
          : "";
      title = `Low ${lowSecScoreFmt} JTI Reading Contrasts With SPS Profile in ${lowSecEntity.entity}`;
      summary = `${lowSecEntity.entity} records a ${lowSecScoreFmt} JTI reading alongside ${lowSecEntity.SPS != null ? formatNum(lowSecEntity.SPS, 1) : topScoreFmt} SPS.`;
      leadNarrative = `A ${lowSecScoreFmt} JTI reading in ${lowSecEntity.entity} contrasts with its primary SPS standing on ${dateStr}, illustrating how ${secLabel} values vary across jurisdictions${peerNote}.`;
      break;
    }
    case "08": {
      title = `Enforcement Tempo Lifts ${leadMover.entity} (${moverDelta} SPS) While ${secWatchLeader.entity} Leads JTI Watch`;
      summary = `${leadMover.entity} gained ${moverDelta} SPS while ${secWatchLeader.entity} led JTI watch readings (${secScoreFmt}).`;
      leadNarrative = `Primary ${metricLabel} gains in ${leadMover.entity} (${moverDelta} to ${moverScoreFmt} SPS) run alongside ${secLabel} readings in ${secWatchLeader.entity} (${secScoreFmt} JTI) on ${dateStr}, highlighting uneven movement across primary and secondary indicators.`;
      break;
    }
    case "09": {
      title = `Containment Profile Places ${lowSecEntity.entity} at ${lowSecScoreFmt} JTI Across Federation`;
      summary = `${lowSecEntity.entity} records ${lowSecScoreFmt} JTI while ${topEntity} leads SPS (${topScoreFmt}).`;
      leadNarrative = `${lowSecEntity.entity} registers ${lowSecScoreFmt} JTI on ${dateStr}, while ${topEntity} paces the primary ${metricLabel} table at ${topScoreFmt} SPS.`;
      break;
    }
    case "10": {
      title = `${topEntity} Commands Top Tier on Enforcement (${topScoreFmt} SPS) Across 37 Commands`;
      summary = `${topEntity} holds the federation-wide SPS lead at ${topScoreFmt} ahead of ${runnerUp.entity} (${runnerUpScoreFmt}).`;
      leadNarrative = `${topEntity} commands the top tier across the 37 jurisdictions at ${topScoreFmt} SPS on ${dateStr}, outpacing runner-up ${runnerUp.entity} (${runnerUpScoreFmt} SPS) and third-placed ${thirdPlace.entity} (${thirdPlaceScoreFmt} SPS).`;
      break;
    }
    case "11": {
      const zoneLeaderName = (topZoneObj.leader && topZoneObj.leader.entity) || topEntity;
      const peerNote =
        topEntity && topEntity !== zoneLeaderName
          ? ` alongside national frontrunner ${topEntity} (${topScoreFmt} SPS)`
          : "";
      title = `${topZoneObj.zone} Zone Paces Regional Averages Behind ${zoneLeaderName} (${topZoneLeaderScoreFmt} SPS)`;
      summary = `${topZoneObj.zone} leads geopolitical zone averages while ${topEntity} holds first place at ${topScoreFmt} SPS.`;
      leadNarrative = `Geopolitical zone aggregation on ${dateStr} puts ${topZoneObj.zone} at the forefront of subnational ${metricLabel} telemetry, anchored by ${zoneLeaderName} (${topZoneLeaderScoreFmt} SPS)${peerNote}.`;
      break;
    }
    case "12": {
      title = `Regional Enforcement Momentum Lifts ${leadMover.entity} (${moverDelta}) and ${secondMover.entity}`;
      summary = `${leadMover.entity} (${moverDelta}) and ${secondMover.entity} led upward SPS movement on ${dateStr}.`;
      leadNarrative = `Coordinated upward movement across tracked commands lifted ${leadMover.entity} (${moverDelta} to ${moverScoreFmt} SPS) and ${secondMover.entity} on ${dateStr}, reinforcing the upper tier behind ${topEntity} (${topScoreFmt} SPS).`;
      break;
    }
    case "13": {
      title = `Top-Three Security Margin Narrows to ${top3Margin} Points Behind ${topEntity} at ${topScoreFmt} SPS`;
      summary = `Only ${top3Margin} SPS points separate ${topEntity}, ${runnerUp.entity}, and ${thirdPlace.entity} at the summit.`;
      leadNarrative = `A ${top3Margin}-point spread separates the top three commands on the ${metricLabel} board as of ${dateStr}, with ${topEntity} (${topScoreFmt} SPS) narrowly ahead of ${runnerUp.entity} (${runnerUpScoreFmt} SPS) and ${thirdPlace.entity} (${thirdPlaceScoreFmt} SPS).`;
      break;
    }
    case "14": {
      const watchPair =
        secWatchSecond.entity && secWatchSecond.entity !== secWatchLeader.entity
          ? `${secWatchLeader.entity} (${secScoreFmt} JTI) and ${secWatchSecond.entity} (${secSecondScoreFmt} JTI)`
          : `${secWatchLeader.entity} (${secScoreFmt} JTI)`;
      title = `Threat Pressure Concentrated in ${secWatchLeader.entity} at ${secScoreFmt} JTI on Watch Index`;
      summary = `${watchPair} lead JTI watch readings while ${topEntity} holds ${topScoreFmt} SPS.`;
      leadNarrative = `Elevated ${secLabel} readings center on ${watchPair} on ${dateStr}, contrasting with primary ${metricLabel} leader ${topEntity} at ${topScoreFmt} SPS.`;
      break;
    }
    case "15": {
      title = `${runnerUp.entity} Consolidates Top-Tier Security Standing at ${runnerUpScoreFmt} SPS Behind ${topEntity}`;
      summary = `${runnerUp.entity} holds second place at ${runnerUpScoreFmt} SPS behind ${topEntity} (${topScoreFmt} SPS).`;
      leadNarrative = `Sustained performance keeps ${runnerUp.entity} firmly inside the top tier at ${runnerUpScoreFmt} SPS on ${dateStr}, trailing frontrunner ${topEntity} (${topScoreFmt} SPS) by ${runnerUpMargin} points.`;
      break;
    }
    case "16": {
      title = `${topEntity} Anchors Operational Readiness at ${topScoreFmt} SPS Across Federation`;
      summary = `${topEntity} maintains its SPS lead at ${topScoreFmt} while ${leadMover.entity} gains ${moverDelta}.`;
      leadNarrative = `Operational readiness and patrol execution keep ${topEntity} at the summit of the ${metricLabel} standings on ${topScoreFmt} SPS as of ${dateStr}, while ${leadMover.entity} posts the day's strongest upward gain at ${moverDelta} SPS.`;
      break;
    }
    case "17": {
      title = `Tactical Deployment Shift Moves ${leadMover.entity} by ${moverDelta} to ${moverScoreFmt} SPS`;
      summary = `${leadMover.entity} shifted ${moverDelta} SPS to ${moverScoreFmt} as ${topEntity} held ${topScoreFmt} SPS.`;
      leadNarrative = `Tactical and operational adjustments coincided with a ${moverDelta} SPS shift in ${leadMover.entity} (now ${moverScoreFmt} SPS) on ${dateStr}, while ${topEntity} retained first place nationwide at ${topScoreFmt} SPS.`;
      break;
    }
    case "18": {
      title = `Command Accountability Benchmarks Keep ${topEntity} Ahead at ${topScoreFmt} SPS`;
      summary = `${topEntity} (${topScoreFmt} SPS) and ${secWatchLeader.entity} (${secScoreFmt} JTI) anchor accountability telemetry on ${dateStr}.`;
      leadNarrative = `Operational accountability and response benchmarks across the 37 commands on ${dateStr} place ${topEntity} first on ${topScoreFmt} SPS, while ${secWatchLeader.entity} registers ${secScoreFmt} JTI on the secondary watch index.`;
      break;
    }
    case "19": {
      title = `Field Execution Milestones Lift ${leadMover.entity} by ${moverDelta} to ${moverScoreFmt} SPS`;
      summary = `${leadMover.entity} gained ${moverDelta} SPS on field execution milestones behind leader ${topEntity} (${topScoreFmt}).`;
      leadNarrative = `Concrete field execution lifted ${leadMover.entity} by ${moverDelta} to ${moverScoreFmt} SPS on ${dateStr}, while ${topEntity} remained atop the federation table at ${topScoreFmt} SPS.`;
      break;
    }
    case "20": {
      title = `Secondary Readings Place ${secWatchLeader.entity} at ${secScoreFmt} JTI as ${topEntity} Leads SPS`;
      summary = `${secWatchLeader.entity} leads JTI readings (${secScoreFmt}) while ${topEntity} tops SPS (${topScoreFmt}).`;
      leadNarrative = `Secondary watch readings place ${secWatchLeader.entity} at the top of the ${secLabel} list at ${secScoreFmt} JTI on ${dateStr}, while ${topEntity} maintains the overall ${metricLabel} lead at ${topScoreFmt} SPS.`;
      break;
    }
    case "21": {
      title = `${topEntity} Rolling Security Trajectory Holds ${topScoreFmt} SPS Ahead of Weekly Rollover`;
      summary = `${topEntity} sustains its rolling SPS lead at ${topScoreFmt} ahead of ${runnerUp.entity} (${runnerUpScoreFmt}).`;
      leadNarrative = `Progressive rolling telemetry across the 37 commands on ${dateStr} keeps ${topEntity} ahead at ${topScoreFmt} SPS, maintaining momentum over ${runnerUp.entity} (${runnerUpScoreFmt} SPS).`;
      break;
    }
    case "22": {
      title = `Midweek Command Filings Reshape Security Rankings Ahead of Friday Rollover`;
      summary = `Midweek SPS shifts span ${maxNeg} to ${maxPos} behind leader ${topEntity} (${topScoreFmt} SPS).`;
      leadNarrative = `Midweek telemetry across all 37 jurisdictions on ${dateStr} records SPS deltas ranging from ${maxNeg} to ${maxPos}, with ${leadMover.entity} (${moverDelta}) posting the sharpest gain behind ${topEntity} (${topScoreFmt} SPS).`;
      break;
    }
    case "23": {
      title = `Weekly Policing Rollover: ${topEntity} Closes Window at ${topScoreFmt} SPS Across 37 Commands`;
      summary = `Friday weekly rollover confirms ${topEntity} at ${topScoreFmt} SPS across the 37 jurisdictions.`;
      leadNarrative = `Closing the Friday weekly rollover window on ${dateStr}, ${topEntity} finishes atop the 37-jurisdiction ${metricLabel} standings at ${topScoreFmt} SPS, while ${lowSecEntity.entity} registers ${lowSecScoreFmt} JTI.`;
      break;
    }
    case "24": {
      title = `${topEntity} Extends Subnational Security Lead at ${topScoreFmt} SPS Over ${runnerUp.entity}`;
      summary = `${topEntity} defends first place on ${topScoreFmt} SPS ahead of ${runnerUp.entity} (${runnerUpScoreFmt} SPS).`;
      leadNarrative = `${topEntity} extends its hold on first place across the 37 commands at ${topScoreFmt} SPS on ${dateStr}, keeping runner-up ${runnerUp.entity} (${runnerUpScoreFmt} SPS) and ${thirdPlace.entity} (${thirdPlaceScoreFmt} SPS) behind.`;
      break;
    }
    case "25":
    default: {
      title = `Cumulative Policing Telemetry: ${leadMover.entity} Leads ${moverDelta} SPS Gains Behind ${topEntity}`;
      summary = `${leadMover.entity} leads ${moverDelta} SPS gains while ${topEntity} holds ${topScoreFmt} SPS.`;
      leadNarrative = `Cumulative subnational telemetry across the 37 jurisdictions as of ${dateStr} highlights ${leadMover.entity} (${moverDelta} SPS) for net upward movement while ${topEntity} anchors the overall ${metricLabel} table at ${topScoreFmt} SPS.`;
      break;
    }
  }

  const top3Text = primaryTop3.length
    ? formatList(
        primaryTop3,
        (r, idx) => `${idx + 1}. ${r.entity} (${formatNum(r.score, 1)} SPS, ${formatDelta(r.delta)})`
      )
    : `${topEntity} (${topScoreFmt} SPS)`;

  const p1 =
    `Leading ${metricLabel} positions across the 37 jurisdictions on ${dateStr} stand at ${top3Text}. ` +
    (runnerUp && runnerUp.entity !== topEntity
      ? `${topEntity} holds a ${runnerUpMargin}-point margin over ${runnerUp.entity} in the primary ranking.`
      : `Daily SPS readings reflect comparative performance across state commands.`);

  const secText = secondaryTop.length
    ? formatList(
        secondaryTop,
        (r) => `${r.entity} (${formatNum(r.score ?? r[secondaryKey] ?? 0, 1)} JTI, ${formatDelta(r.delta)})`
      )
    : "";

  const p2 = secText
    ? `On the ${secLabel} side, notable readings include ${secText}, ` +
      `highlighting jurisdictions where secondary threat or pressure indicators diverge from top SPS totals.`
    : `Secondary JTI readings across the 37 jurisdictions continue to be tracked alongside SPS movement.`;

  const trailingText = trailing.length
    ? formatList(
        trailing,
        (r) => `${r.entity} (${formatNum(r[primaryKey], 1)} SPS, ${formatDelta(r[`${primaryKey}_delta`])})`
      )
    : "";

  const p3 = trailingText
    ? `Lower-ranked commands on the SPS board include ${trailingText}, ` +
      `illustrating the spread between frontrunners and trailing jurisdictions as of ${dateStr}.`
    : `Rankings across all 37 commands remain updated for ${dateStr}.`;

  const p4 = buildRegionalMeanSentence(jurisdictions, {
    primaryKeys: [primaryKey, "sps", "sps_score", "score", "primary_score"],
    secondaryKeys: [secondaryKey, "jti", "jti_score", "secondary_score"],
    primaryUnit: primaryKey,
    secondaryUnit: secondaryKey,
    entityLabel: "jurisdictions"
  });

  return {
    state: featuredState,
    title,
    summary,
    leadNarrative,
    storyBody: [p1, p2, p3, p4],
    labels: [...new Set([
      "News Report",
      "Diploman Times",
      verticalTag,
      featuredState,
      `Angle ${angleId}`
    ])],
    featuredImage: {
      src: "",
      alt: `${featuredState} ${verticalTag} Telemetry`,
      target_url: DIPLOMAN_TIMES_URL
    }
  };
}

function main() {
  const args = process.argv.slice(2);
  const getArg = (flag, def = "") => {
    const idx = args.indexOf(flag);
    return idx >= 0 && args[idx + 1] ? args[idx + 1] : def;
  };

  const vertical = getArg("--vertical", "governancescore").toLowerCase();
  const nowIso = new Date().toISOString();
  const runDateStr = normalizeUtcDate(getArg("--date", nowIso.slice(0, 10)), nowIso.slice(0, 10));
  const selectionPath = getArg("--selection", path.join("state", vertical, "latest_selection.json"));
  const metricsPath = getArg("--metrics", path.join("state", vertical, "daily_metrics_summary.json"));
  const queuePath = getArg("--queue", "news-queue.json");
  const subdomainQueuePath = getArg("--subdomain-queue", "subdomain-queue.json");

  const selection = loadJson(selectionPath, {});
  const metrics = loadJson(metricsPath, {});
  const repoRoot = path.dirname(path.resolve(queuePath));
  const effectiveDataDate = normalizeUtcDate(
    selection.effective_data_date || metrics.effective_data_date || runDateStr,
    runDateStr
  );

  let draft;
  if (vertical === "footballtally") {
    draft = buildFootballDraft(selection, metrics, effectiveDataDate, repoRoot, runDateStr);
  } else if (vertical === "policingintel") {
    draft = buildPolicingDraft(selection, metrics, effectiveDataDate, runDateStr);
  } else {
    draft = buildGovernanceDraft(selection, metrics, effectiveDataDate, repoRoot, runDateStr);
  }

  const sched = getVerticalSchedule(vertical);
  const scheduleFields = resolveScheduleFields(runDateStr, vertical, nowIso);
  const itemId = `${sched.prefix}-${runDateStr}`;
  const socialExcerpt = buildSocialExcerpt({
    vertical,
    title: draft.title,
    summary: draft.summary,
    url: DIPLOMAN_TIMES_URL
  });

  const queueItem = {
    id: itemId,
    vertical,
    source_domain: selection.domain || DIPLOMAN_TIMES_URL,
    ...scheduleFields,
    effective_data_date: effectiveDataDate,
    cadence_mode: selection.cadence_mode || "weekday_active",
    iso_week: selection.iso_week || null,
    month_key: selection.month_key || null,
    weekend_summary_context: selection.weekend_summary_context || { summary_type: "none" },
    selected_angle_id: selection.selected_angle_id || "01",
    selected_angle_name: selection.angle_name || selection.selected_angle_name || "",
    family: selection.family || "general",
    opening_class: selection.opening_class || "entity_first",
    ...(draft.state ? { state: draft.state } : {}),
    ...(draft.executive ? { executive: draft.executive } : {}),
    title: draft.title,
    summary: draft.summary,
    lead_narrative: draft.leadNarrative,
    story_body: draft.storyBody,
    labels: draft.labels,
    featured_image: draft.featuredImage,
    social_excerpt: socialExcerpt,
    published: false,
    published_at_utc: null,
    published_url: null
  };

  // 1. Update Main Portal Queue (news-queue.json)
  const queueDoc = loadJson(queuePath, { schema_version: "1.0.0", items: [] });
  const existingItems = Array.isArray(queueDoc.items) ? queueDoc.items : [];
  const filtered = existingItems.filter((item) => {
    if (item.id === itemId) return false;
    if (item.vertical === vertical && item.run_date_utc === runDateStr && item.published !== true) {
      return false;
    }
    return true;
  });

  const promoted = promoteDueScheduledItems(filtered, nowIso, false);
  promoted.push(queueItem);

  saveJson(queuePath, {
    schema_version: queueDoc.schema_version || "1.0.0",
    updated_at_utc: nowIso,
    items: promoted
  });

  // 2. For Governance Score, also generate & queue Subdomain-Exclusive Dispatch (subdomain-queue.json)
  let subdomainQueueItem = null;
  if (vertical === "governancescore") {
    const registry = loadGovernorsRegistry(repoRoot);
    const subDraft = buildGovernanceSubdomainDispatch(selection, metrics, runDateStr, registry);
    const subSched = resolveSubdomainScheduleFields(runDateStr, vertical, nowIso);
    const subItemId = `${subSched.prefix}-${runDateStr}`;
    const subSocialExcerpt = buildSocialExcerpt({
      vertical,
      title: subDraft.title,
      summary: subDraft.summary,
      url: GOVERNANCE_SUBDOMAIN_URL
    });

    subdomainQueueItem = {
      id: subItemId,
      vertical,
      target_portal: "subdomain",
      subdomain_domain: subSched.domain,
      run_date_utc: subSched.run_date_utc,
      status: subSched.status,
      queued_at_utc: subSched.queued_at_utc,
      publish_after_utc: subSched.publish_after_utc,
      publish_window_utc: subSched.publish_window_utc,
      publish_window_wat: subSched.publish_window_wat,
      prepared_at_utc: subSched.prepared_at_utc,
      effective_data_date: subDraft.effectiveDataDate,
      cadence_mode: selection.cadence_mode || "weekday_active",
      iso_week: selection.iso_week || null,
      month_key: selection.month_key || null,
      weekend_summary_context: selection.weekend_summary_context || { summary_type: "none" },
      selected_angle_id: selection.selected_angle_id || "01",
      selected_angle_name: selection.angle_name || selection.selected_angle_name || "",
      state: subDraft.state,
      executive: subDraft.executive,
      title: subDraft.title,
      summary: subDraft.summary,
      lead_narrative: subDraft.leadNarrative,
      story_body: subDraft.storyBody,
      table_html: subDraft.tableHtml,
      labels: subDraft.labels,
      featured_image: subDraft.featuredImage,
      social_excerpt: subSocialExcerpt,
      published: false,
      published_at_utc: null,
      published_url: null
    };

    const subDoc = loadJson(subdomainQueuePath, { schema_version: "1.0.0", items: [] });
    const existingSubItems = Array.isArray(subDoc.items) ? subDoc.items : [];
    const filteredSub = existingSubItems.filter((item) => {
      if (item.id === subItemId) return false;
      if (item.vertical === vertical && item.run_date_utc === runDateStr && item.published !== true) {
        return false;
      }
      return true;
    });

    const promotedSub = promoteDueScheduledItems(filteredSub, nowIso, true);
    promotedSub.push(subdomainQueueItem);

    saveJson(subdomainQueuePath, {
      schema_version: subDoc.schema_version || "1.0.0",
      updated_at_utc: nowIso,
      items: promotedSub
    });
  }

  console.log(
    JSON.stringify(
      {
        status: "QUEUED",
        main_portal_item: queueItem,
        ...(subdomainQueueItem ? { subdomain_item: subdomainQueueItem } : {})
      },
      null,
      2
    )
  );
}

module.exports = {
  buildGovernanceDraft,
  buildGovernanceSubdomainDispatch,
  buildGovernanceSubdomainTableHtml,
  buildPolicingDraft,
  buildFootballDraft,
  getWeekendRollupBlock,
  generateFootballTelemetryCardPng,
  resolveScheduleFields,
  resolveSubdomainScheduleFields,
  promoteDueScheduledItems,
  buildSocialExcerpt
};

if (require.main === module) {
  main();
}
