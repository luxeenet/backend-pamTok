const sduiService = require("./sdui.service");

const genericSduiService = {
  column: (children = [], style = {}, options = {}) => {
    return sduiService.createComponent({
      type: "column",
      style,
      data: {
        crossAxisAlignment: options.crossAxisAlignment || "center",
        mainAxisAlignment: options.mainAxisAlignment || "start",
        mainAxisSize: options.mainAxisSize || "max",
      },
    }, children);
  },

  row: (children = [], style = {}, options = {}) => {
    return sduiService.createComponent({
      type: "row",
      style,
      data: {
        crossAxisAlignment: options.crossAxisAlignment || "center",
        mainAxisAlignment: options.mainAxisAlignment || "start",
        mainAxisSize: options.mainAxisSize || "max",
      },
    }, children);
  },

  stack: (children = [], style = {}, options = {}) => {
    return sduiService.createComponent({
      type: "stack",
      style,
      data: {
        alignment: options.alignment || "topLeft",
      },
    }, children);
  },

  container: (child = null, style = {}, options = {}) => {
    const component = sduiService.createComponent({
      type: "container",
      style,
      data: {
        width: options.width || null,
        height: options.height || null,
        padding: options.padding || null,
        margin: options.margin || null,
      },
      action: options.action || null,
    });
    if (child) {
      component.children = [child];
    }
    return component;
  },

  text: (text, style = {}, options = {}) => {
    return sduiService.createComponent({
      type: "text",
      style: {
        textColor: style.color || null,
        ...style
      },
      data: {
        text,
        maxLines: options.maxLines || null,
        overflow: options.overflow || null,
        textAlign: options.textAlign || "left",
        style: {
          fontSize: style.fontSize || 14,
          fontWeight: style.fontWeight || "normal",
          useGradient: style.useGradient || false,
        }
      }
    });
  },

  button: (label, action = null, style = {}, options = {}) => {
    return sduiService.createComponent({
      type: "button",
      style: {
        accentColor: style.backgroundColor || null,
        borderRadius: style.borderRadius || 8,
        ...style
      },
      data: {
        label,
        isPrimary: options.isPrimary !== false,
      },
      action
    });
  },

  textField: (name, placeholder, isObscure = false, style = {}) => {
    return sduiService.createComponent({
      type: "textfield",
      style,
      data: {
        name,
        placeholder,
        isObscure,
      }
    });
  },

  spacer: () => {
    return {
      type: "spacer",
      data: {},
      style: {}
    };
  },

  sizedBox: (width = null, height = null) => {
    return {
      type: "sizedbox",
      data: { width, height },
      style: {}
    };
  }
};

// Helper: extend createComponent in sduiService to populate children field if provided
const originalCreateComponent = sduiService.createComponent;
sduiService.createComponent = function(args, children = null) {
  const comp = originalCreateComponent(args);
  if (children) {
    comp.children = children;
  }
  return comp;
};

module.exports = genericSduiService;
