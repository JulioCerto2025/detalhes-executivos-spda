(vl-load-com)

(setq *SPDA_BASE_URL* "http://localhost:3000/")

(defun spda-open-url (u /)
  (if (vl-catch-all-error-p (vl-catch-all-apply 'vl-shell-execute (list u "" "" "open")))
    (startapp "explorer.exe" u)
  )
  (princ)
)

(defun c:SPDA_OPEN_PANEL ( / )
  (spda-open-url *SPDA_BASE_URL*)
  (princ "\nSPDA Panel: aberto.")
)

(defun c:SPDA_REPORT ( / )
  (spda-open-url (strcat *SPDA_BASE_URL* "?auto=report"))
  (princ "\nSPDA Report: acionado.")
)

(defun c:SPDA_EXPORT_DXF ( / )
  (spda-open-url (strcat *SPDA_BASE_URL* "?auto=dxf"))
  (princ "\nSPDA DXF: export acionado.")
)

(defun c:SPDA_EXPORT_PDF ( / )
  (spda-open-url (strcat *SPDA_BASE_URL* "?auto=pdf"))
  (princ "\nSPDA PDF: export acionado.")
)

(princ)
