export default function SvgAttributeFooter({
  svgAttributeElements,
  availableCategories,
  categoryFilter,
  setCategoryFilter,
  attributeFilter,
  setAttributeFilter,
  attributeGroups,
  showDataCategoryFilter,
  showAttributeFilter,
  styles,
}) {
  const categories = [
    ...new Set([
      "Identity",
      "Card",
      ...svgAttributeElements.map((element) => element.category),
    ]),
  ];

  return (
    <>
      <datalist id="svg-element-categories">
        {categories.map((category) => (
          <option key={category} value={category} />
        ))}
      </datalist>

      <div style={styles.attributeFilters}>
        {showDataCategoryFilter && (
          <details style={styles.filterDropdown}>
            <summary>Data Category Filter</summary>
            <div style={styles.filterOptions}>
              {["All", ...availableCategories].map((category) => (
                <label key={category} style={styles.filterOption}>
                  <input
                    type="checkbox"
                    checked={categoryFilter.includes(category)}
                    onChange={(event) =>
                      setCategoryFilter((previous) =>
                        event.target.checked
                          ? category === "All"
                            ? ["All"]
                            : [
                                ...previous.filter((item) => item !== "All"),
                                category,
                              ]
                          : previous.filter((item) => item !== category),
                      )
                    }
                  />{" "}
                  {category}
                </label>
              ))}
            </div>
          </details>
        )}

        {showAttributeFilter && (
          <details style={styles.filterDropdown}>
            <summary>Attribute Filter</summary>
            <div style={styles.filterOptions}>
              {attributeGroups.map((group) => (
                <label key={group} style={styles.filterOption}>
                  <input
                    type="checkbox"
                    checked={attributeFilter.includes(group)}
                    onChange={(event) =>
                      setAttributeFilter((previous) => {
                        if (event.target.checked) {
                          return group === "Show all attributes"
                            ? ["Show all attributes"]
                            : [
                                ...previous.filter(
                                  (item) => item !== "Show all attributes",
                                ),
                                group,
                              ];
                        }
                        return previous.filter((item) => item !== group);
                      })
                    }
                  />{" "}
                  {group}
                </label>
              ))}
            </div>
          </details>
        )}
      </div>
    </>
  );
}
