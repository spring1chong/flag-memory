(function () {
  "use strict";

  const countries = new Map(window.FLAG_COUNTRIES.map((country) => [country.code, country]));
  const groups = window.FLAG_LOOKALIKES || [];
  const list = document.getElementById("compare-list");
  const count = document.getElementById("lookalike-count");

  if (count) count.textContent = String(groups.length);

  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  };

  groups.forEach((group, groupIndex) => {
    const card = make("article", "compare-card");

    const head = make("div", "compare-head");
    head.append(
      make("span", "compare-index", String(groupIndex + 1).padStart(2, "0")),
      make("h2", "compare-title", group.title)
    );

    const flags = make("div", "compare-flags");
    group.flags.forEach((code) => {
      const country = countries.get(code);
      if (!country) return;

      const figure = make("figure", "compare-flag");
      const link = make("a", "compare-flag-link");
      link.href = `flags/${country.code}.svg`;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.title = `查看${country.name}国旗大图`;
      link.setAttribute("aria-label", `查看${country.name}国旗大图`);

      const image = make("img");
      image.src = `flags/${country.code}.svg`;
      image.alt = `${country.name}国旗`;
      image.draggable = false;
      link.appendChild(image);

      const caption = make("figcaption");
      caption.append(
        make("strong", "", country.name),
        make("span", "", (group.captions && group.captions[code]) || "")
      );

      figure.append(link, caption);
      flags.appendChild(figure);
    });

    const note = make("p", "compare-note");
    note.append(make("strong", "", "怎么区分："), document.createTextNode(group.note));

    card.append(head, flags, note);
    list.appendChild(card);
  });
})();
