document.addEventListener("DOMContentLoaded", function () {
  const filterItems = (searchTerm) => {
    document.querySelectorAll(".bibliography.unloaded").forEach((element) => element.classList.remove("unloaded"));
    document.querySelectorAll(".bibliography > li").forEach((element) => {
      element.classList.toggle("unloaded", !element.textContent.toLowerCase().includes(searchTerm));
    });

    document.querySelectorAll("h2.bibliography").forEach(function (element) {
      let iterator = element.nextElementSibling; // get next sibling element after h2, which can be h3 or ol
      let hideFirstGroupingElement = true;
      // iterate until next group element (h2), which is already selected by the querySelectorAll(-).forEach(-)
      while (iterator && iterator.tagName !== "H2") {
        if (iterator.tagName === "OL") {
          const ol = iterator;
          const unloadedSiblings = ol.querySelectorAll(":scope > li.unloaded");
          const totalSiblings = ol.querySelectorAll(":scope > li");

          if (unloadedSiblings.length === totalSiblings.length) {
            ol.previousElementSibling.classList.add("unloaded"); // Add the '.unloaded' class to the previous grouping element (e.g. year)
            ol.classList.add("unloaded"); // Add the '.unloaded' class to the OL itself
          } else {
            hideFirstGroupingElement = false; // there is at least some visible entry, don't hide the first grouping element
          }
        }
        iterator = iterator.nextElementSibling;
      }
      // Add unloaded class to first grouping element (e.g. year) if no item left in this group
      if (hideFirstGroupingElement) {
        element.classList.add("unloaded");
      }
    });
  };

  const updateInputField = () => {
    const fragment = window.location.hash.slice(1);
    let hashValue = fragment;
    try {
      hashValue = decodeURIComponent(fragment);
    } catch {
      // Keep malformed escapes as literal search text.
    }
    const target = document.getElementById(hashValue);
    const paper = target?.matches(".publications .bibliography > li [id]") ? target : null;
    document.getElementById("bibsearch").value = "";
    filterItems("");

    if (paper) {
      const align = () => {
        if (window.location.hash.slice(1) !== fragment) return;
        const headerBottom = document.querySelector("#navbar")?.getBoundingClientRect().bottom ?? 0;
        const top = paper.getBoundingClientRect().top + window.scrollY - headerBottom - 12;
        window.scrollTo({ top, behavior: "instant" });
      };
      requestAnimationFrame(align);
      if (document.readyState !== "complete") window.addEventListener("load", () => requestAnimationFrame(align), { once: true });
    }
  };

  // Sensitive search. Only start searching if there's been no input for 300 ms
  let timeoutId;
  document.getElementById("bibsearch").addEventListener("input", function () {
    clearTimeout(timeoutId); // Clear the previous timeout
    const searchTerm = this.value.toLowerCase();
    timeoutId = setTimeout(() => filterItems(searchTerm), 300);
  });

  window.addEventListener("hashchange", () => {
    clearTimeout(timeoutId);
    updateInputField();
  }); // Update the filter when the hash changes

  updateInputField(); // Update filter when page loads
});
