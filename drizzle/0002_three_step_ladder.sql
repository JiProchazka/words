-- The ladder went from 5 steps (choice, recall, cloze, typed, scenario) to 3 (recall, typed, scenario).
-- Map each word's old step to the matching new one; learned words stay learned.
UPDATE `words` SET `stage` = CASE
  WHEN `stage` >= 5 THEN 3
  WHEN `stage` = 4 THEN 2
  WHEN `stage` >= 2 THEN 1
  ELSE 0
END;
